import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, Errors } from "@/lib/errors";
import {
  requireSubmissionAccess,
  requireSubmissionTeacher,
  type SubmissionContext,
} from "@/lib/permissions";
import { toReportDTO } from "./dto";
import { readFileByKey } from "./storage";
import { getPlagiarismProvider } from "@/lib/plagiarism";
import { clampSimilarity } from "@/lib/plagiarism";
import type { SessionUser } from "@/lib/auth";

async function loadReportFull(submissionId: number) {
  return prisma.plagiarismReport.findUnique({
    where: { submissionId },
    include: {
      submission: {
        include: {
          student: { select: { id: true, firstName: true, lastName: true } },
          assignment: {
            include: {
              course: {
                include: { teacher: { select: { id: true, firstName: true, lastName: true } } },
              },
            },
          },
        },
      },
    },
  });
}

async function reportDtoOrNull(submissionId: number) {
  const provider = getPlagiarismProvider();
  const report = await loadReportFull(submissionId);
  return report ? toReportDTO(report, provider.mock) : null;
}

async function upsertPending(submission: SubmissionContext, externalScanId: string | null) {
  const provider = getPlagiarismProvider();
  const data = {
    submissionId: submission.id,
    status: "PENDING" as const,
    provider: provider.name,
    storageKey: submission.storageKey,
    externalScanId,
    similarity: null,
    sources: Prisma.JsonNull,
    errorMessage: null,
    checkedAt: null,
  };
  const existing = await prisma.plagiarismReport.findUnique({
    where: { submissionId: submission.id },
  });
  if (existing) {
    return prisma.plagiarismReport.update({ where: { id: existing.id }, data });
  }
  return prisma.plagiarismReport.create({ data });
}

export async function startScan(user: SessionUser, submissionId: number, force: boolean) {
  const submission = await requireSubmissionTeacher(submissionId, user);

  const existing = await prisma.plagiarismReport.findUnique({
    where: { submissionId },
  });
  if (existing?.status === "PENDING") {
    throw Errors.conflict("Provera je već u toku.");
  }
  if (existing?.status === "COMPLETED" && !force) {
    throw Errors.conflict("Provera je već završena. Ponovite uz potvrdu zamene.");
  }

  const file = readFileByKey(submission.storageKey);
  if (!file) throw Errors.conflict("Dokument nije dostupan na disku.");

  const provider = getPlagiarismProvider();
  const localScanId = crypto.randomUUID();

  // Rezerviši PENDING pre eksternog poziva (sprečava paralelne provere).
  await upsertPending(submission, null);

  let result;
  try {
    result = await provider.submit(
      { buffer: file.buffer, fileName: submission.fileName, mimeType: submission.mimeType },
      localScanId,
    );
  } catch (e) {
    // Evidentiraj neuspeh da se ne bi automatski duplirali zahtevi.
    const msg = e instanceof Error ? e.message.slice(0, 500) : "Greška provajdera.";
    await prisma.plagiarismReport.update({
      where: { submissionId },
      data: { status: "FAILED", errorMessage: msg },
    });
    throw e;
  }

  if (result.status === "COMPLETED") {
    await prisma.plagiarismReport.update({
      where: { submissionId },
      data: {
        status: "COMPLETED",
        externalScanId: result.externalScanId ?? null,
        similarity: clampSimilarity(result.similarity),
        sources: (result.sources ?? []) as unknown as object[],
        checkedAt: new Date(),
        errorMessage: null,
      },
    });
    return { report: await reportDtoOrNull(submissionId), status: 200 as const };
  }

  if (result.status === "FAILED") {
    await prisma.plagiarismReport.update({
      where: { submissionId },
      data: { status: "FAILED", externalScanId: result.externalScanId ?? null, errorMessage: result.errorMessage?.slice(0, 500) ?? "Greška provajdera." },
    });
    throw new ApiError(502, "PROVIDER_FAILED", result.errorMessage ?? "Provera nije uspela.");
  }

  // PENDING
  await prisma.plagiarismReport.update({
    where: { submissionId },
    data: { externalScanId: result.externalScanId ?? localScanId },
  });
  return { report: await reportDtoOrNull(submissionId), status: 202 as const };
}

export async function refreshScan(user: SessionUser, submissionId: number) {
  await requireSubmissionTeacher(submissionId, user);

  const report = await prisma.plagiarismReport.findUnique({ where: { submissionId } });
  if (!report) throw Errors.notFound("Provera nije pokrenuta.");
  if (report.status !== "PENDING" || !report.externalScanId) {
    return reportDtoOrNull(submissionId);
  }

  const provider = getPlagiarismProvider();
  const result = await provider.getResult(report.externalScanId);

  if (result.status === "COMPLETED") {
    await prisma.plagiarismReport.update({
      where: { submissionId },
      data: {
        status: "COMPLETED",
        similarity: clampSimilarity(result.similarity),
        sources: (result.sources ?? []) as unknown as object[],
        checkedAt: new Date(),
        errorMessage: null,
      },
    });
  } else if (result.status === "FAILED") {
    await prisma.plagiarismReport.update({
      where: { submissionId },
      data: { status: "FAILED", errorMessage: result.errorMessage?.slice(0,500) ?? "Greška provajdera." },
    });
  }

  return reportDtoOrNull(submissionId);
}

export async function getReport(user: SessionUser, submissionId: number) {
  await requireSubmissionAccess(submissionId, user);
  return reportDtoOrNull(submissionId);
}

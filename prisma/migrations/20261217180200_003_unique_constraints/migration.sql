-- CreateIndex
CREATE UNIQUE INDEX `enrollments_studentId_courseId_key` ON `enrollments`(`studentId`, `courseId`);

-- CreateIndex
CREATE UNIQUE INDEX `submissions_studentId_assignmentId_key` ON `submissions`(`studentId`, `assignmentId`);

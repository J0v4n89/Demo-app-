/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Uveri se da upload folder i fontovi nisu statički servirani iz public/.
  // Dokumenti se čitaju isključivo kroz zaštićeni binarni handler /files/submissions/[id].
};

export default nextConfig;

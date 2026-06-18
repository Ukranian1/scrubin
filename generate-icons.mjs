import sharp from 'sharp';

// SVG logo: teal rounded square + stethoscope silhouette
const svgIcon = (size) => {
  const s = size;
  const r = s * 0.22; // corner radius
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#34B5AA"/>
      <stop offset="100%" stop-color="#23857C"/>
    </linearGradient>
    <clipPath id="rounded">
      <rect width="${s}" height="${s}" rx="${r}" ry="${r}"/>
    </clipPath>
  </defs>

  <!-- Background -->
  <rect width="${s}" height="${s}" rx="${r}" ry="${r}" fill="url(#bg)"/>

  <g clip-path="url(#rounded)">
    <!-- Stethoscope chest piece (circle at bottom) -->
    <circle
      cx="${s * 0.5}"
      cy="${s * 0.685}"
      r="${s * 0.13}"
      fill="none"
      stroke="white"
      stroke-width="${s * 0.075}"
    />
    <!-- Stethoscope tube: U-curve -->
    <path
      d="
        M ${s * 0.29} ${s * 0.265}
        L ${s * 0.29} ${s * 0.52}
        Q ${s * 0.29} ${s * 0.685} ${s * 0.37} ${s * 0.685}
        L ${s * 0.5} ${s * 0.685}
      "
      fill="none"
      stroke="white"
      stroke-width="${s * 0.075}"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <path
      d="
        M ${s * 0.71} ${s * 0.265}
        L ${s * 0.71} ${s * 0.52}
        Q ${s * 0.71} ${s * 0.685} ${s * 0.63} ${s * 0.685}
        L ${s * 0.5} ${s * 0.685}
      "
      fill="none"
      stroke="white"
      stroke-width="${s * 0.075}"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <!-- Ear tips -->
    <circle cx="${s * 0.29}" cy="${s * 0.255}" r="${s * 0.065}" fill="white"/>
    <circle cx="${s * 0.71}" cy="${s * 0.255}" r="${s * 0.065}" fill="white"/>
  </g>
</svg>`;
};

for (const size of [192, 512]) {
  await sharp(Buffer.from(svgIcon(size)))
    .png()
    .toFile(`public/icon-${size}.png`);
  console.log(`✓ icon-${size}.png`);
}

export const money = (n: number | string | undefined | null): string =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });

export const todayISO = (): string => new Date().toISOString().slice(0, 10);

export const addYearsISO = (dateStr: string, years: number): string => {
  const d = dateStr ? new Date(dateStr) : new Date();
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10);
};

export const mapPinUrl = (lat: number, lng: number): string =>
  `https://www.google.com/maps/@?api=1&map_action=map&center=${lat}%2C${lng}&zoom=18`;

export const mapEmbedUrl = (lat: number, lng: number): string =>
  `https://maps.google.com/maps?q=${lat},${lng}&z=16&output=embed`;

export const streetViewUrl = (lat: number, lng: number): string =>
  `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat}%2C${lng}&heading=35&pitch=0&fov=85`;

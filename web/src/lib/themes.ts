/* Темы оформления и зверьки-талисманы (перенесено из старого приложения без изменений вида). */
export type ThemeGroup = "cozy" | "winter" | "spring" | "summer" | "autumn"
export type ThemeVars = Record<string, string>
export interface Theme { id: string; g: ThemeGroup; name: string; m: string; acc: string; pat: string; v: ThemeVars; dark: boolean }

export function mascotSvg(type: string, acc = ""): string {
  const face = `<circle cx="50" cy="58" r="31" fill="var(--m1)" stroke="var(--mline)" stroke-width="3"/>`;
  const eyes = (y: number) => `<circle cx="39" cy="${y}" r="3.8" fill="var(--mline)"/><circle cx="61" cy="${y}" r="3.8" fill="var(--mline)"/><circle cx="40.3" cy="${y-1.3}" r="1.3" fill="#fff"/><circle cx="62.3" cy="${y-1.3}" r="1.3" fill="#fff"/>`;
  const blush = `<ellipse cx="31" cy="66" rx="6" ry="3.6" fill="var(--blush)" opacity=".75"/><ellipse cx="69" cy="66" rx="6" ry="3.6" fill="var(--blush)" opacity=".75"/>`;
  const mouth = `<path d="M45 65 q2.5 3.2 5 0 q2.5 3.2 5 0" fill="none" stroke="var(--mline)" stroke-width="2.4" stroke-linecap="round"/>`;
  const S = `stroke="var(--mline)" stroke-width="3" stroke-linejoin="round"`;
  let back = "", ears = "", extra = "", e = eyes(57), m = mouth, f = face, bl = blush;
  if (type === "bunny") ears = `<ellipse cx="37" cy="22" rx="8.5" ry="21" fill="var(--m1)" ${S} transform="rotate(-10 37 22)"/><ellipse cx="37" cy="24" rx="3.8" ry="13" fill="var(--m2)" transform="rotate(-10 37 24)"/><ellipse cx="63" cy="22" rx="8.5" ry="21" fill="var(--m1)" ${S} transform="rotate(10 63 22)"/><ellipse cx="63" cy="24" rx="3.8" ry="13" fill="var(--m2)" transform="rotate(10 63 24)"/>`;
  if (type === "cat") ears = `<path d="M23 44 L27 13 L47 31 Z" fill="var(--m1)" ${S}/><path d="M29 36 L30 21 L40 30 Z" fill="var(--m2)"/><path d="M77 44 L73 13 L53 31 Z" fill="var(--m1)" ${S}/><path d="M71 36 L70 21 L60 30 Z" fill="var(--m2)"/>`;
  if (type === "bear") ears = `<circle cx="27" cy="32" r="11" fill="var(--m1)" ${S}/><circle cx="27" cy="32" r="5" fill="var(--m2)"/><circle cx="73" cy="32" r="11" fill="var(--m1)" ${S}/><circle cx="73" cy="32" r="5" fill="var(--m2)"/>`, extra = `<ellipse cx="50" cy="67" rx="10" ry="7" fill="var(--m2)" opacity=".7"/>`;
  if (type === "frog"){ ears = `<circle cx="34" cy="33" r="13" fill="var(--m1)" ${S}/><circle cx="66" cy="33" r="13" fill="var(--m1)" ${S}/>`;
    e = `<circle cx="34" cy="33" r="6" fill="#fff"/><circle cx="66" cy="33" r="6" fill="#fff"/><circle cx="35" cy="34" r="3.8" fill="var(--mline)"/><circle cx="67" cy="34" r="3.8" fill="var(--mline)"/>`;
    m = `<path d="M38 64 q12 10 24 0" fill="none" stroke="var(--mline)" stroke-width="2.6" stroke-linecap="round"/>`; }
  if (type === "chick"){ ears = `<path d="M46 27 q-2 -12 6 -14 q-4 6 2 12 q2 -9 9 -8 q-6 4 -5 11" fill="var(--m2)" stroke="var(--mline)" stroke-width="2.4" stroke-linejoin="round"/>`;
    m = `<path d="M45 63 L55 63 L50 70 Z" fill="var(--m2)" stroke="var(--mline)" stroke-width="2.2" stroke-linejoin="round"/>`; }
  if (type === "sheep"){ ears = [[30,34],[44,26],[58,26],[71,34],[22,50],[78,50]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="11" fill="var(--m1)" ${S}/>`).join("") + `<ellipse cx="19" cy="60" rx="8" ry="5" fill="var(--m2)" stroke="var(--mline)" stroke-width="2.5"/><ellipse cx="81" cy="60" rx="8" ry="5" fill="var(--m2)" stroke="var(--mline)" stroke-width="2.5"/>`; extra = `<circle cx="50" cy="60" r="26" fill="var(--m2)" opacity=".35"/>`; }
  if (type === "fox"){ ears = `<path d="M22 46 L24 12 L46 30 Z" fill="var(--m2)" ${S}/><path d="M78 46 L76 12 L54 30 Z" fill="var(--m2)" ${S}/>`;
    extra = `<path d="M24 62 q26 22 52 0 q-8 16 -26 17 q-18 -1 -26 -17Z" fill="#fff" opacity=".9"/><circle cx="50" cy="63" r="3" fill="var(--mline)"/>`; }
  if (type === "penguin"){ extra = `<path d="M50 38 C34 38 26 50 28 64 C30 80 42 86 50 86 C58 86 70 80 72 64 C74 50 66 38 50 38Z" fill="#fff"/>`;
    m = `<path d="M44 63 L56 63 L50 70 Z" fill="#FFAA4C" stroke="var(--mline)" stroke-width="2" stroke-linejoin="round"/>`; }
  if (type === "snowman"){ e = `<circle cx="40" cy="55" r="3.6" fill="#222"/><circle cx="60" cy="55" r="3.6" fill="#222"/>`;
    m = `<path d="M50 61 L68 65 L50 66 Z" fill="#FF8A3D" stroke="#C9621F" stroke-width="1.5" stroke-linejoin="round"/>` + [40,45,50,55,60].map((x, i) => `<circle cx="${x}" cy="${74 + (i === 0 || i === 4 ? -2 : i === 2 ? 1 : 0)}" r="1.8" fill="#222"/>`).join(""); }
  if (type === "hedgehog"){ const pts: string[] = []; for (let i = 0; i <= 16; i++){ const a = Math.PI * (1.05 + i * 0.9 / 16), r = i % 2 ? 44 : 32; pts.push((50 + r * Math.cos(a)).toFixed(1) + "," + (58 + r * Math.sin(a)).toFixed(1)); }
    back = `<polygon points="${pts.join(" ")} 50,58" fill="var(--m2)" ${S}/>`; extra = `<circle cx="50" cy="65" r="3.4" fill="var(--mline)"/>`; m = `<path d="M46 70 q4 3 8 0" fill="none" stroke="var(--mline)" stroke-width="2.2" stroke-linecap="round"/>`; }
  if (type === "owl"){ ears = `<path d="M24 40 L26 16 L42 30 Z" fill="var(--m2)" ${S}/><path d="M76 40 L74 16 L58 30 Z" fill="var(--m2)" ${S}/>`;
    e = `<circle cx="38" cy="54" r="10" fill="#fff" stroke="var(--mline)" stroke-width="2.5"/><circle cx="62" cy="54" r="10" fill="#fff" stroke="var(--mline)" stroke-width="2.5"/><circle cx="39" cy="55" r="4.5" fill="var(--mline)"/><circle cx="61" cy="55" r="4.5" fill="var(--mline)"/><circle cx="40.5" cy="53.5" r="1.5" fill="#fff"/><circle cx="62.5" cy="53.5" r="1.5" fill="#fff"/>`;
    m = `<path d="M46 64 L54 64 L50 71 Z" fill="#FFB347" stroke="var(--mline)" stroke-width="2" stroke-linejoin="round"/>`; extra = `<path d="M36 76 q4 -3 8 0 q4 -3 8 0 q4 -3 8 0" fill="none" stroke="var(--m2)" stroke-width="2.4" stroke-linecap="round"/>`; }
  /* accessories */
  let top = "", under = "";
  if (acc === "antlers") back += `<g fill="none" stroke="#8B5A3C" stroke-width="4" stroke-linecap="round"><path d="M34 32 L28 12 M30 20 L20 16 M29 15 L34 6"/><path d="M66 32 L72 12 M70 20 L80 16 M71 15 L66 6"/></g>`, extra += `<circle cx="50" cy="67" r="4.5" fill="#E5484D"/>`;
  if (acc === "santa") top = `<path d="M24 38 C30 18 52 6 78 12 L70 30 Z" fill="#E5484D" ${S}/><rect x="20" y="31" width="58" height="11" rx="5.5" fill="#fff" ${S}/><circle cx="80" cy="12" r="6.5" fill="#fff" ${S}/>`;
  if (acc === "knit") top = `<path d="M22 42 C22 18 78 18 78 42 Z" fill="var(--m2)" ${S}/><rect x="19" y="36" width="62" height="10" rx="5" fill="#fff" ${S}/><path d="M34 26 v8 M42 23 v10 M50 22 v11 M58 23 v10 M66 26 v8" stroke="#fff" stroke-width="2" opacity=".6"/><circle cx="50" cy="17" r="7" fill="#fff" ${S}/>`;
  if (acc === "scarf") under = `<path d="M24 80 Q50 92 76 80 L76 88 Q50 100 24 88 Z" fill="var(--m2)" ${S}/><rect x="58" y="86" width="11" height="13" rx="3" fill="var(--m2)" ${S}/><path d="M33 86 l3 -6 M43 89 l3 -7 M53 89 l3 -7 M63 87 l3 -7" stroke="#fff" stroke-width="2" opacity=".7"/>`;
  if (acc === "leaf") top = `<g transform="rotate(-25 66 24)"><path d="M66 10 C78 16 78 32 66 38 C54 32 54 16 66 10Z" fill="#E8833A" ${S}/><path d="M66 14 V36" stroke="var(--mline)" stroke-width="2"/></g>`;
  if (acc === "beret") top = `<ellipse cx="46" cy="31" rx="27" ry="10" fill="#B8475E" ${S} transform="rotate(-10 46 31)"/><path d="M46 21 l2 -6" stroke="var(--mline)" stroke-width="3" stroke-linecap="round"/>`;
  if (acc === "rainhat") top = `<path d="M30 34 C30 14 70 14 70 34 Z" fill="#F2C318" ${S}/><path d="M14 38 Q50 22 86 38 Q50 44 14 38Z" fill="#F2C318" ${S}/>`;
  if (acc === "flowers") top = [[28,38],[38,30],[50,27],[62,30],[72,38]].map(([x, y], i) => `<g>${[0,72,144,216,288].map(a => `<circle cx="${(x + 4.2 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(y + 4.2 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="3.4" fill="${i % 2 ? "#fff" : "var(--m2)"}" stroke="var(--mline)" stroke-width="1.2"/>`).join("")}<circle cx="${x}" cy="${y}" r="2.4" fill="#FFD447"/></g>`).join("");
  if (acc === "bow") top = `<g transform="translate(68 30) rotate(15)"><path d="M0 0 L-12 -8 L-12 8 Z" fill="var(--accent)" ${S}/><path d="M0 0 L12 -8 L12 8 Z" fill="var(--accent)" ${S}/><circle r="4" fill="var(--accent)" ${S}/></g>`;
  if (acc === "sunglasses") top = `<g><rect x="29" y="${type === "frog" ? 27 : 50}" width="17" height="12" rx="5" fill="#2B2B3A"/><rect x="54" y="${type === "frog" ? 27 : 50}" width="17" height="12" rx="5" fill="#2B2B3A"/><path d="M46 ${type === "frog" ? 31 : 54} h8" stroke="#2B2B3A" stroke-width="3"/><path d="M32 ${type === "frog" ? 30 : 53} l5 0" stroke="#fff" stroke-width="2" opacity=".6"/></g>`;
  if (acc === "strawhat") top = `<ellipse cx="50" cy="34" rx="40" ry="9" fill="#EBC77D" ${S}/><path d="M32 33 C32 14 68 14 68 33 Z" fill="#EBC77D" ${S}/><path d="M32 30 Q50 35 68 30 L68 33 Q50 38 32 33Z" fill="var(--accent)"/>`;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${back}${ears}${f}${extra}${bl}${e}${m}${under}${top}</svg>`;
}
export const GROUPS: [ThemeGroup, string][] = [["cozy","🧸 Уютные"],["winter","🎄 Новогодние"],["spring","🌷 Весенние"],["summer","🍉 Летние"],["autumn","🍂 Осенние"]];
const DARKV: ThemeVars = {der:"#9DBDF5",die:"#F5A3C4",das:"#8FDDB5",ok:"#8FDDB5",bad:"#FF9AA8",mid:"#F2C879"};
const T = (id: string, g: ThemeGroup, name: string, m: string, acc: string, pat: string, v: ThemeVars, dark?: boolean | number): Theme => ({id, g, name, m, acc, pat, v, dark:!!dark});
export const THEMES: Theme[] = [
  T("strawberry","cozy","Клубничное молоко","bunny","","dots",{bg:"#FFF1F4",card:"#FFFFFF",ink:"#5A3D4B",muted:"#9A7D8B",accent:"#FF8FB1","accent-ink":"#FFFFFF",accent2:"#FFD3E0",line:"#F6D9E3",soft:"#FFE9F0",dot:"#FFD9E4",hl:"#FFE7A3",hl2:"#FFF3CF",shadow:"rgba(200,120,150,.18)",m1:"#FFFFFF",m2:"#FFB8CC",mline:"#5A3D4B",blush:"#FF9DB8"}),
  T("mint","cozy","Мятный чай","frog","","dots",{bg:"#EEFAF4",card:"#FFFFFF",ink:"#2F4A40",muted:"#7A958A",accent:"#4FC496","accent-ink":"#FFFFFF",accent2:"#C9F0DF",line:"#D3EDE2",soft:"#E3F6EC",dot:"#CFEEDF",hl:"#FFE7A3",hl2:"#FFF5D6",shadow:"rgba(70,150,120,.16)",m1:"#A8E6C2",m2:"#7FD3A5",mline:"#2F4A40",blush:"#FF9DB8"}),
  T("blueberry","cozy","Черничный пирог","cat","","dots",{bg:"#F4F1FF",card:"#FFFFFF",ink:"#3F3A66",muted:"#8A84B3",accent:"#9B8CFF","accent-ink":"#FFFFFF",accent2:"#DDD6FF",line:"#E2DDFA",soft:"#ECE8FF",dot:"#DCD5FF",hl:"#FFE3A8",hl2:"#FFF3D3",shadow:"rgba(110,95,200,.16)",m1:"#D8D0FF",m2:"#FFC2D9",mline:"#3F3A66",blush:"#FF9DB8"}),
  T("peach","cozy","Персиковый йогурт","bear","","dots",{bg:"#FFF4EC",card:"#FFFFFF",ink:"#5B4033",muted:"#A48877",accent:"#FF9F7A","accent-ink":"#FFFFFF",accent2:"#FFD9C7",line:"#F8DFD0",soft:"#FFEBDF",dot:"#FFDCC8",hl:"#FFE7A3",hl2:"#FFF4D6",shadow:"rgba(210,130,90,.17)",m1:"#F3CDAA",m2:"#E9A88A",mline:"#5B4033",blush:"#FF9D9D"}),
  T("lemon","cozy","Лимонный пудинг","chick","","dots",{bg:"#FFFBE6",card:"#FFFFFF",ink:"#4F4630",muted:"#9B9070",accent:"#F2BE2E","accent-ink":"#4F4630",accent2:"#FFEFB0",line:"#F5EBC4",soft:"#FFF5CF",dot:"#FBEDB0",hl:"#C7F0DA",hl2:"#E8F8EE",shadow:"rgba(190,160,60,.17)",m1:"#FFE27A",m2:"#FFAA5C",mline:"#4F4630",blush:"#FF9D9D"}),
  T("cloud","cozy","Облачко","sheep","","dots",{bg:"#EEF6FF",card:"#FFFFFF",ink:"#33475E",muted:"#7F93AA",accent:"#76B3FF","accent-ink":"#FFFFFF",accent2:"#D4E8FF",line:"#DCE9F8",soft:"#E6F1FF",dot:"#D2E5FB",hl:"#FFE7A3",hl2:"#FFF5D6",shadow:"rgba(90,140,200,.17)",m1:"#FFFFFF",m2:"#FFD1DC",mline:"#33475E",blush:"#FFA9C0"}),
  T("fox","cozy","Тыквенный латте","fox","","dots",{bg:"#FFF6EE",card:"#FFFFFF",ink:"#5A3E2E",muted:"#A68A74",accent:"#F08A4B","accent-ink":"#FFFFFF",accent2:"#FFDCC2",line:"#F6E1CF",soft:"#FFEDE0",dot:"#FBDDC5",hl:"#FFE7A3",hl2:"#FFF4D6",shadow:"rgba(200,120,70,.17)",m1:"#FFB27A",m2:"#F08A4B",mline:"#5A3E2E",blush:"#FF8F8F"}),
  T("night","cozy","Звёздная ночь","cat","","star",{bg:"#23213B",card:"#2F2C4D",ink:"#F3EEFF",muted:"#ABA4CF",accent:"#FFB4D6","accent-ink":"#3A2240",accent2:"#4A4672",line:"#433F68",soft:"#38355C",dot:"#45417A",hl:"#7A5FB0",hl2:"#4A3F75",shadow:"rgba(0,0,0,.35)",m1:"#C9BEFF",m2:"#FFB4D6",mline:"#23213B",blush:"#FF8FB8",...DARKV}, 1),
  /* новогодние */
  T("snowmorning","winter","Снежное утро","penguin","scarf","snow",{bg:"#EEF5FC",card:"#FFFFFF",ink:"#2E4057",muted:"#7D8FA6",accent:"#5B9BD5","accent-ink":"#FFFFFF",accent2:"#D6E7F7",line:"#DCE7F3",soft:"#E7F0FA",dot:"#C6DAF0",hl:"#FFE7A3",hl2:"#FFF5D6",shadow:"rgba(70,110,160,.16)",m1:"#3B4A66",m2:"#E5484D",mline:"#2E4057",blush:"#FF9DB8"}),
  T("gingerbread","winter","Пряничный домик","bear","santa","star",{bg:"#FBF3EA",card:"#FFFFFF",ink:"#5A3B2A",muted:"#A2826C",accent:"#D9534F","accent-ink":"#FFFFFF",accent2:"#F6D7C3",line:"#F0E0D2",soft:"#F7E8DC",dot:"#EBCFB6",hl:"#FFE7A3",hl2:"#FFF4D6",shadow:"rgba(150,90,50,.17)",m1:"#D8A170",m2:"#B9784A",mline:"#5A3B2A",blush:"#FF8F8F"}),
  T("fir","winter","Ёлочка","bear","antlers","snow",{bg:"#F0F7F1",card:"#FFFFFF",ink:"#234235",muted:"#6F8F7F",accent:"#2F8F5B","accent-ink":"#FFFFFF",accent2:"#CFE8D8",line:"#D7EADD",soft:"#E2F2E7",dot:"#C3E0CC",hl:"#FFE3A0",hl2:"#FFF4D6",shadow:"rgba(40,110,70,.16)",m1:"#C99A72",m2:"#A4724D",mline:"#234235",blush:"#FF8F8F"}),
  T("winternight","winter","Зимняя ночь","snowman","knit","snow",{bg:"#1E2A44",card:"#283656",ink:"#EEF3FF",muted:"#A3B1CF",accent:"#8EC5FF","accent-ink":"#1E2A44",accent2:"#34466E",line:"#3A4C74",soft:"#2F3F63",dot:"#3B5180",hl:"#5E7BB8",hl2:"#3B4F80",shadow:"rgba(0,0,0,.35)",m1:"#FFFFFF",m2:"#E5484D",mline:"#1E2A44",blush:"#FFB0C4",...DARKV}, 1),
  /* весенние */
  T("sakura","spring","Сакура","bunny","flowers","flower",{bg:"#FFF6F8",card:"#FFFFFF",ink:"#5B3A4A",muted:"#A07F8F",accent:"#F48FB1","accent-ink":"#FFFFFF",accent2:"#FCD5E3",line:"#F7DDE6",soft:"#FDE9F0",dot:"#F7CCDB",hl:"#FFE7A3",hl2:"#FFF4D6",shadow:"rgba(200,110,150,.17)",m1:"#FFFFFF",m2:"#F8A5C2",mline:"#5B3A4A",blush:"#FF9DB8"}),
  T("lily","spring","Ландыши","sheep","bow","flower",{bg:"#F2FAF2",card:"#FFFFFF",ink:"#2F4A35",muted:"#7A9680",accent:"#6CC07A","accent-ink":"#FFFFFF",accent2:"#D3EFD7",line:"#DCEEDF",soft:"#E5F5E8",dot:"#C8E7CE",hl:"#FFE7A3",hl2:"#FFF5D6",shadow:"rgba(80,150,90,.16)",m1:"#FFFFFF",m2:"#FFC9D6",mline:"#2F4A35",blush:"#FFA9C0"}),
  T("lilac","spring","Сирень","cat","flowers","flower",{bg:"#F7F2FC",card:"#FFFFFF",ink:"#46365E",muted:"#8F80A8",accent:"#B48BE0","accent-ink":"#FFFFFF",accent2:"#E6D8F6",line:"#EAE0F5",soft:"#F0E8FA",dot:"#DCCBF0",hl:"#FFE7A3",hl2:"#FFF5D6",shadow:"rgba(130,90,180,.16)",m1:"#FFFFFF",m2:"#D7B8F3",mline:"#46365E",blush:"#FFA9C8"}),
  T("tulips","spring","Тюльпаны","chick","bow","heart",{bg:"#FFF7EF",card:"#FFFFFF",ink:"#533B2E",muted:"#A0877A",accent:"#FF7F6E","accent-ink":"#FFFFFF",accent2:"#FFD8CF",line:"#F8E3D8",soft:"#FFEDE5",dot:"#FAD2C4",hl:"#FFEFA0",hl2:"#FFF7D6",shadow:"rgba(210,110,90,.17)",m1:"#FFE27A",m2:"#FF9F80",mline:"#533B2E",blush:"#FF9D9D"}),
  /* летние */
  T("watermelon","summer","Арбуз","frog","sunglasses","seed",{bg:"#F3FBF3",card:"#FFFFFF",ink:"#2F4636",muted:"#7C9784",accent:"#FF6F91","accent-ink":"#FFFFFF",accent2:"#CDEFD3",line:"#DAEEDD",soft:"#E5F6E8",dot:"#F7BFCC",hl:"#FFE7A3",hl2:"#FFF5D6",shadow:"rgba(70,140,90,.16)",m1:"#9EDCAE",m2:"#6CC07A",mline:"#2F4636",blush:"#FF8FA8"}),
  T("sea","summer","Морской бриз","cat","strawhat","wave",{bg:"#EEF8FA",card:"#FFFFFF",ink:"#24485A",muted:"#6F95A5",accent:"#2BA6C4","accent-ink":"#FFFFFF",accent2:"#CBEAF2",line:"#D5ECF2",soft:"#E0F3F7",dot:"#B9E0EA",hl:"#FFE7A3",hl2:"#FFF6D6",shadow:"rgba(40,130,160,.16)",m1:"#FFFFFF",m2:"#FFC2D0",mline:"#24485A",blush:"#FFA9C0"}),
  T("lemonade","summer","Лимонад","chick","sunglasses","dots",{bg:"#FBFCE8",card:"#FFFFFF",ink:"#3F4A28",muted:"#8C9670",accent:"#9BCB3C","accent-ink":"#FFFFFF",accent2:"#ECF5C0",line:"#EBF0C9",soft:"#F3F7D6",dot:"#E2EAAE",hl:"#FFD6E2",hl2:"#FFEFF4",shadow:"rgba(140,160,60,.16)",m1:"#FFE45C",m2:"#FFAA5C",mline:"#3F4A28",blush:"#FF9D9D"}),
  T("icecream","summer","Пломбир","bear","bow","heart",{bg:"#FFF8F0",card:"#FFFFFF",ink:"#4E3B3B",muted:"#9E8A86",accent:"#7FCBB6","accent-ink":"#24453E",accent2:"#FFD9E3",line:"#F5E6DF",soft:"#FDEEEA",dot:"#F6D3DA",hl:"#FFE7A3",hl2:"#FFF5D6",shadow:"rgba(160,120,110,.16)",m1:"#FFF3E2",m2:"#FFB8CC",mline:"#4E3B3B",blush:"#FF9DB8"}),
  /* осенние */
  T("leaffall","autumn","Листопад","hedgehog","leaf","leaf",{bg:"#FFF5EC",card:"#FFFFFF",ink:"#5B3A22",muted:"#A6846B",accent:"#E07B39","accent-ink":"#FFFFFF",accent2:"#FAD7BC",line:"#F3E1D0",soft:"#FCEADB",dot:"#F1CBA8",hl:"#FFE7A3",hl2:"#FFF4D6",shadow:"rgba(190,110,50,.17)",m1:"#F6E2C8",m2:"#9A6A45",mline:"#5B3A22",blush:"#FF9D8F"}),
  T("mulled","autumn","Глинтвейн","cat","scarf","star",{bg:"#FBF1F2",card:"#FFFFFF",ink:"#5A2E3A",muted:"#A57E88",accent:"#B8475E","accent-ink":"#FFFFFF",accent2:"#F1CBD3",line:"#F0DCE0",soft:"#F8E5E9",dot:"#EBC9D0",hl:"#FFE3A0",hl2:"#FFF2D6",shadow:"rgba(150,60,80,.16)",m1:"#F0C9A0",m2:"#B8475E",mline:"#5A2E3A",blush:"#FF9DB0"}),
  T("owl","autumn","Совиный вечер","owl","beret","leaf",{bg:"#FAF6EA",card:"#FFFFFF",ink:"#4A4130",muted:"#978C72",accent:"#C9A227","accent-ink":"#3A3220",accent2:"#EFE2B8",line:"#EDE5CC",soft:"#F4EDD6",dot:"#E5D7AC",hl:"#FFE09A",hl2:"#FFF3CF",shadow:"rgba(140,120,60,.16)",m1:"#C49A6C",m2:"#7A5A3C",mline:"#4A4130",blush:"#FF9D8F"}),
  T("rainy","autumn","Дождливый день","chick","rainhat","drop",{bg:"#EFF3F6",card:"#FFFFFF",ink:"#34404C",muted:"#7E8B98",accent:"#F2B705","accent-ink":"#34404C",accent2:"#DCE6EE",line:"#DFE6EC",soft:"#E7EDF2",dot:"#C9D7E3",hl:"#FFE7A3",hl2:"#FFF6D6",shadow:"rgba(70,90,110,.16)",m1:"#FFE27A",m2:"#FFAA5C",mline:"#34404C",blush:"#FF9D9D"})
];
export function mixHex(a: string, b: string, k: number): string { const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return "#" + x.map((v, i) => Math.round(v * (1 - k) + y[i] * k).toString(16).padStart(2, "0")).join(""); }
export function patternCSS(t: Theme): [string, string] {
  const c = t.pat === "dots" ? t.v.dot : mixHex(t.v.dot, t.v.bg, .45);
  if (t.pat === "dots") return [`radial-gradient(${c} 1.6px,transparent 1.8px)`, "22px 22px"];
  const shapes: Record<string, string> = {
    snow: `<g stroke="${c}" stroke-width="1.6" stroke-linecap="round"><path d="M12 5v14M5.9 8.5l12.2 7M5.9 15.5l12.2-7"/></g><circle cx="38" cy="36" r="1.8" fill="${c}"/><g stroke="${c}" stroke-width="1.3" stroke-linecap="round" transform="translate(30 4) scale(.6)"><path d="M12 5v14M5.9 8.5l12.2 7M5.9 15.5l12.2-7"/></g>`,
    star: `<path d="M12 4 L13.6 10.4 L20 12 L13.6 13.6 L12 20 L10.4 13.6 L4 12 L10.4 10.4Z" fill="${c}"/><circle cx="36" cy="34" r="1.7" fill="${c}"/><path d="M38 6 l.9 2.6 2.6.9 -2.6.9 -.9 2.6 -.9-2.6 -2.6-.9 2.6-.9Z" fill="${c}"/>`,
    leaf: `<path d="M12 4 C20 8 20 18 12 22 C4 18 4 8 12 4Z" fill="${c}" transform="rotate(-30 12 13)"/><circle cx="36" cy="36" r="1.8" fill="${c}"/><path d="M34 8 C39 10 39 16 34 18 C29 16 29 10 34 8Z" fill="${c}" transform="rotate(40 34 13)" opacity=".8"/>`,
    flower: `${[0,72,144,216,288].map(a => `<circle cx="${(12 + 3.6 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(12 + 3.6 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="2.8" fill="${c}"/>`).join("")}<circle cx="36" cy="34" r="1.8" fill="${c}"/><ellipse cx="36" cy="10" rx="2" ry="3.4" fill="${c}" transform="rotate(30 36 10)"/>`,
    heart: `<path d="M12 19 C4 13 6 6 12 9 C18 6 20 13 12 19Z" fill="${c}"/><circle cx="36" cy="34" r="1.8" fill="${c}"/>`,
    drop: `<path d="M12 4 C15 10 17 13 17 15.5 A5 5 0 0 1 7 15.5 C7 13 9 10 12 4Z" fill="${c}"/><path d="M36 26 C38 30 39 32 39 33.5 A3 3 0 0 1 33 33.5 C33 32 34 30 36 26Z" fill="${c}"/>`,
    wave: `<path d="M2 14 q5 -6 10 0 t10 0" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/><path d="M26 36 q4 -5 8 0 t8 0" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>`,
    seed: `<ellipse cx="12" cy="12" rx="2.4" ry="4" fill="${c}" transform="rotate(20 12 12)"/><ellipse cx="34" cy="32" rx="2.2" ry="3.6" fill="${c}" transform="rotate(-25 34 32)"/>`
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="-8 -8 64 64">${shapes[t.pat] || ""}</svg>`;
  return [`url("data:image/svg+xml,${encodeURIComponent(svg)}")`, "64px 64px"];
}
export function season(): ThemeGroup { const mo = new Date().getMonth(); return mo === 11 || mo <= 1 ? "winter" : mo <= 4 ? "spring" : mo <= 7 ? "summer" : "autumn"; }
export const PHRASES = ["Hallo! 💕","Du schaffst das!","Weiter so! ✨","Super gemacht!","Ein Wort am Tag 🌸","Ich glaube an dich!","Los geht’s!","Schön, dass du da bist!","Gut gemacht! 💖","Lesen macht klug 📖"];

const BASE_VARS: ThemeVars = { der: "#3F73C6", die: "#D04F86", das: "#2F9469", ok: "#2F9469", bad: "#D9566A", mid: "#C98A2B" }

export const themeById = (id: string): Theme | undefined => THEMES.find(t => t.id === id)

/** Переменные темы → CSS-переменные документа и цвет строки состояния. */
export function applyThemeVars(t: Theme): void {
  const r = document.documentElement.style
  for (const [k, v] of Object.entries({ ...BASE_VARS, ...t.v })) r.setProperty("--" + k, v)
  const [pi, ps] = patternCSS(t)
  r.setProperty("--pat", pi)
  r.setProperty("--patsz", ps)
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t.v.bg)
}

/** Стиль плитки темы в настройках: её фон, узор и цвета зверька. */
export function themeTileStyle(t: Theme): Record<string, string> {
  const [pi, ps] = patternCSS(t)
  return {
    backgroundColor: t.v.bg, backgroundImage: pi, backgroundSize: ps, color: t.v.ink,
    "--m1": t.v.m1, "--m2": t.v.m2, "--mline": t.v.mline, "--blush": t.v.blush, "--accent": t.v.accent,
  }
}

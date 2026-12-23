import { Inter, Montserrat, Poppins, Roboto } from "next/font/google";
import type { FontFamily } from "@/lib/certificates/template-config";

const inter = Inter({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--ed-inter" });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--ed-montserrat" });
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--ed-poppins" });
const roboto = Roboto({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--ed-roboto" });

export const EDITOR_FONT_CLASSES = [inter, montserrat, poppins, roboto].map((f) => f.variable).join(" ");

/** CSS font-family value for each bundled family (the same files are embedded in generated PDFs). */
export const EDITOR_FONT_CSS: Record<FontFamily, string> = {
  Inter: inter.style.fontFamily,
  Montserrat: montserrat.style.fontFamily,
  Poppins: poppins.style.fontFamily,
  Roboto: roboto.style.fontFamily,
};

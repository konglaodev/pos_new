import type { Metadata } from "next";
import { Noto_Sans_Lao } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { getCurrentUser } from "@/lib/auth";
import { CurrencyProvider } from "@/components/CurrencyProvider";

const notoLao = Noto_Sans_Lao({
  variable: "--font-lao",
  subsets: ["lao", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ລະບົບຂາຍໜ້າຮ້ານ POS",
  description: "ລະບົບຂາຍໜ້າຮ້ານ — ຈັດການສິນຄ້າ, ສະຕັອກ ແລະ ການຂາຍ",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();

  return (
    <html lang="lo" className={`${notoLao.variable} h-full`}>
      <body className="min-h-full font-sans">
        <CurrencyProvider currency={user?.shop?.currency}>
          {user && <Nav user={user} />}
          <main className="mx-auto w-full max-w-[1400px] px-4 py-6">{children}</main>
        </CurrencyProvider>
      </body>
    </html>
  );
}

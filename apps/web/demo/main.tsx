import { createRoot } from "react-dom/client";
import Home from "@/app/page";
import LoginPage from "@/app/login/page";
import ProjectPage from "@/app/project/page";
import ReportPage from "@/app/report/page";
import NcrPage from "@/app/ncr/page";
import ChecklistPage from "@/app/checklist/page";
import WeeklyPage from "@/app/weekly/page";
import ReviewPage from "@/app/review/page";
import AdminPage from "@/app/admin/page";
import { SessionProvider } from "@/lib/session";
import { reset } from "./fake/store";
import { useRoute } from "./nav";

const pages: Record<string, () => JSX.Element> = {
  "/": Home,
  "/login": LoginPage,
  "/project": ProjectPage,
  "/report": ReportPage,
  "/ncr": NcrPage,
  "/checklist": ChecklistPage,
  "/weekly": WeeklyPage,
  "/review": ReviewPage,
  "/admin": AdminPage,
};

function Banner() {
  return (
    <div className="no-print flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-sand px-3 py-1.5 text-center text-xs text-white">
      <span>نسخة تجريبية تعمل داخل المتصفح: البيانات تجريبية ومحفوظة على جهازك فقط.</span>
      <button
        className="underline"
        onClick={() => {
          reset();
          window.location.reload();
        }}
      >
        إعادة ضبط البيانات
      </button>
    </div>
  );
}

function App() {
  const route = useRoute();
  const Page = pages[route.path] ?? Home;
  return (
    <SessionProvider>
      <Banner />
      <Page key={`${route.path}?${route.params.toString()}`} />
    </SessionProvider>
  );
}

createRoot(document.getElementById("root")!).render(<App />);

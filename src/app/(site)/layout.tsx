import EnquireProvider from "@/components/layout/EnquireProvider";
import ExamSeriesBanner from "@/components/layout/RasBanner";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import LanguageProvider from "@/components/layout/LanguageProvider";
import PageViewTracker from "@/components/layout/PageViewTracker";
import ServiceWorker from "@/components/layout/ServiceWorker";
import SocialWidget from "@/components/layout/SocialWidget";
import QuizFloat from "@/components/layout/QuizFloat";
import QuizAlertPrompt from "@/components/layout/QuizAlertPrompt";
import RegisterFloat from "@/components/layout/RegisterFloat";
import WhatsAppFloat from "@/components/layout/WhatsAppFloat";
import "@/styles/site.css";
import "@/styles/pages.css";
import "@/styles/ras-banner.css";

/** Public website chrome. The admin panel sits outside this group. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <EnquireProvider>
        <div className="site-shell">
          <Header />
          {children}
          <Footer />
          <SocialWidget />
          <QuizFloat />
          <QuizAlertPrompt />
          <RegisterFloat />
          <WhatsAppFloat />
          <ServiceWorker />
          <PageViewTracker />
          <ExamSeriesBanner />
        </div>
      </EnquireProvider>
    </LanguageProvider>
  );
}

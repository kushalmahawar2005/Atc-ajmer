import QuizCard from "@/components/home/QuizCard";
import AboutSection from "@/components/home/AboutSection";
import CoursesGrid from "@/components/home/CoursesGrid";
import EnrollBanner from "@/components/home/EnrollBanner";
import HeroSlider from "@/components/home/HeroSlider";
import YoutubeSection from "@/components/home/YoutubeSection";
import StatsStrip from "@/components/home/StatsStrip";
import Testimonials from "@/components/home/Testimonials";
import ThreeColumnSection from "@/components/home/ThreeColumnSection";
import StructuredData from "@/components/seo/StructuredData";
import { getHeroSlides, getNewBatches } from "@/lib/content/site";
import "@/styles/home.css";

// Admin saves refresh this page instantly; the timer also replaces whatever
// a local build baked in with production data within a minute.
export const revalidate = 60;

export default async function HomePage() {
  const [slides, batches] = await Promise.all([getHeroSlides(), getNewBatches()]);
  return (
    <>
      <StructuredData />
      <div className="container home-page">
        <HeroSlider slides={slides} />
        <StatsStrip />
        <EnrollBanner batches={batches} />
        <AboutSection />
        <CoursesGrid />
        <QuizCard />
        <ThreeColumnSection />
        <YoutubeSection />
        <Testimonials />
      </div>
    </>
  );
}

import { CtaSection } from '@/components/CtaSection';
import { Faq } from '@/components/Faq';
import { HomeAppLine, HomeFeatures, HomeHero, HomePeople, HomeTools } from '@/components/HomeSections';
import { Pricing } from '@/components/Pricing';
import { JsonLd, faqJsonLd, appJsonLd } from '@/lib/seo';
import { MARKETING_FAQ } from '@/lib/faqs';

export default function HomePage() {
  return (
    <>
      <HomeHero />
      <HomeTools />
      <HomeFeatures />
      <HomePeople />
      <Pricing />
      <Faq />
      <CtaSection title="Cost your next dish" description="Open CostMyDish in your browser, add your ingredients and type what you paid. You see the cost and a selling price as you type." />
      <HomeAppLine />
      <JsonLd data={faqJsonLd(MARKETING_FAQ)} />
      {/* The app listing lives on the homepage only: on every page it showed as a product snippet */}
      <JsonLd data={appJsonLd()} />
    </>
  );
}

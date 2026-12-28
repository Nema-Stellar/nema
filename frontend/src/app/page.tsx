import { localizedMetadata } from "@/i18n/metadata";
import { isTestNetwork, networkLabel } from "@/config/network.mts";
import { config } from "@/lib/config";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { IdleStats } from "@/components/landing/IdleStats";
import { FinalCta, Safety } from "@/components/landing/Safety";
import { YieldSources } from "@/components/landing/YieldSources";

export const generateMetadata = () => localizedMetadata("home");

export default function Home() {
  return (
    <>
      <Hero />
      <IdleStats />
      <HowItWorks />
      <YieldSources />
      <Safety />
      <FinalCta testNetwork={isTestNetwork(config.network) ? networkLabel(config.network) : undefined} />
    </>
  );
}

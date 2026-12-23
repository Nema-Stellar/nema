import { localizedMetadata } from "@/i18n/metadata";
import { VaultAlerts } from "@/components/vault/VaultAlerts";
import { VaultApp } from "@/components/vault/VaultApp";

export const generateMetadata = () => localizedMetadata("vault");

export default function VaultPage() {
  return <><VaultApp /><VaultAlerts /></>;
}

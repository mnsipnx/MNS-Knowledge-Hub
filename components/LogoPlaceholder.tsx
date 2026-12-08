import Image from "next/image";
import ipnxLogo from "@/public/images/Screenshot 2026-12-07 115902.png";

export default function LogoPlaceholder() {
  return (
    <Image
      src={ipnxLogo}
      alt="ipNX"
      preload
      className="block h-9 w-auto shrink-0 object-contain"
    />
  );
}

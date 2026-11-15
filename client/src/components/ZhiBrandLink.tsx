import zhiLogo from "@/assets/zhi-logo.png";

export default function ZhiBrandLink() {
  return (
    <a
      href="https://zhisystems.ai"
      aria-label="Visit ZHI Systems"
      className="inline-flex shrink-0 flex-col items-center gap-0.5 rounded-sm text-gray-900 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
    >
      <img src={zhiLogo} alt="" width={36} height={36} className="h-9 w-9 object-contain" />
      <span className="whitespace-nowrap text-[9px] font-medium leading-3 tracking-wide">ZHI SYSTEMS</span>
    </a>
  );
}

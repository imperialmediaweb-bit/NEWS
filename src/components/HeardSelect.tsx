import { HEARD } from "@/lib/heard";

export default function HeardSelect({ className }: { className: string }) {
  return (
    <label className="block text-[14px] font-bold">How did you hear about us? <span className="font-normal text-gray-500">(optional)</span>
      <select name="heard" defaultValue="" className={className}><option value="">Choose one</option>{HEARD.map((x) => <option key={x}>{x}</option>)}</select>
    </label>
  );
}

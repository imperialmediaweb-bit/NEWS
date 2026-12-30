import { HEARD } from "@/lib/heard";

export default function HeardSelect({ className, required = false }: { className: string; required?: boolean }) {
  return (
    <label className="block text-[14px] font-bold">How did you hear about us?{!required && <span className="font-normal text-gray-500"> (optional)</span>}
      <select name="heard" required={required} defaultValue="" className={className}><option value="">Choose one</option>{HEARD.map((x) => <option key={x}>{x}</option>)}</select>
    </label>
  );
}

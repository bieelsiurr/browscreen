import { LuArrowRight, LuMonitor, LuTv, LuTablet, LuSmartphone, LuLaptop, LuAppWindow, LuMousePointer2, LuQrCode, LuKeyboard, LuCheck, LuWifi, LuScan, LuVolume2, LuSettings2, LuGlobe, LuMonitorUp, LuCopy, LuMoveHorizontal, LuPlay, LuAudioLines, LuDownload, LuMaximize, LuRouter } from "react-icons/lu";
import type { GuideId } from "@/i18n/languagePath";

const pc = LuMonitor, browser = LuGlobe, accept = LuCheck, send = LuMonitorUp;
const diagrams = {
  tv: [[pc, send], [LuTv, browser], [pc, accept]],
  tablet: [[pc, send], [LuQrCode, LuTablet], [accept, LuMoveHorizontal]],
  phone: [[pc, send], [LuQrCode, LuSmartphone], [LuKeyboard, accept]],
  laptop: [[LuDownload, pc], [LuLaptop, browser], [accept, LuMaximize]],
  wireless: [[LuRouter, LuWifi], [LuTv, browser], [LuKeyboard, LuSettings2]],
  extend: [[LuKeyboard, send], [LuCopy, LuAppWindow], [LuMoveHorizontal, pc]],
  sound: [[send, LuTv], [LuVolume2, LuTv], [LuMousePointer2, LuVolume2]],
  connection: [[pc, LuPlay], [LuKeyboard, browser], [LuWifi, LuSmartphone]],
  delay: [[LuVolume2, LuTv], [LuPlay, LuAudioLines], [LuSettings2, LuAudioLines]],
  miracast: [[LuWifi, pc], [LuDownload, LuSettings2], [LuTv, browser]],
  compare: [[pc, LuTv], [LuWifi, LuTv], [browser, LuTv]],
  third: [[LuLaptop, pc], [pc, send], [LuAppWindow, LuMoveHorizontal]],
  monitor: [[LuDownload, pc], [pc, LuScan], [LuAppWindow, LuMoveHorizontal]],
};

export function Diagram({ id, step, label }: { id: Exclude<GuideId, "hub">; step: number; label: string }) {
  const [From, To] = diagrams[id][step];
  return <div role="img" aria-label={label} className="mb-5 flex h-28 items-center justify-center gap-5 rounded-3xl bg-white/5">
    <From aria-hidden className="size-12 -rotate-6" strokeWidth={1.6} />
    <LuArrowRight aria-hidden className="size-6 text-white/60" />
    <To aria-hidden className="size-12 rotate-6 text-neon" strokeWidth={1.6} />
  </div>;
}

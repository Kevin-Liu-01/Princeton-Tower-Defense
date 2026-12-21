"use client";
import { usePrincetonTowerDefenseRuntime } from "../hooks/usePrincetonTowerDefenseRuntime";
export default function GameRuntime({ onReady }: { onReady: () => void }) {
  return usePrincetonTowerDefenseRuntime(onReady);
}

"use client";

type Sdk = { login?: () => void; logout?: () => void };

function sdk(): Sdk | null {
  return (window as unknown as { letmeuse?: Sdk }).letmeuse ?? null;
}

export function openLogin(): void {
  sdk()?.login?.();
}

export function logout(): void {
  sdk()?.logout?.();
}

"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import { BackspaceIcon, LockSimpleOpenIcon } from "@phosphor-icons/react"
import { login, type LoginState } from "@/actions/auth"
import { Wordmark } from "@/components/shell/nav"
import { cn } from "@/lib/utils"

export function PinPad({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {})
  const [pin, setPin] = useState("")
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) setPin((p) => (p.length < 8 ? p + e.key : p))
      else if (e.key === "Backspace") setPin((p) => p.slice(0, -1))
      else if (e.key === "Enter") formRef.current?.requestSubmit()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const press = (k: string) => setPin((p) => (k === "back" ? p.slice(0, -1) : p.length < 8 ? p + k : p))

  return (
    <form
      ref={formRef}
      action={(fd) => {
        // Clear the dots as we submit; a wrong PIN leaves them empty for the retry.
        setPin("")
        action(fd)
      }}
      className="flex w-full max-w-[19rem] flex-col items-center">
      <input type="hidden" name="pin" value={pin} />
      <input type="hidden" name="next" value={next} />
      <Wordmark className="text-2xl" />
      <p className="mt-8 text-pencil">Enter your PIN</p>
      <div className={cn("mt-5 flex h-4 items-center gap-3", state.error && !pin && "animate-[shake_0.35s]")} aria-live="polite" aria-label={`${pin.length} digits entered`}>
        {Array.from({ length: Math.max(4, pin.length) }, (_, i) => (
          <span key={i} className={cn("size-3 rounded-full border border-pencil transition-colors", i < pin.length && "border-credit bg-credit")} />
        ))}
      </div>
      <p className="mt-4 h-5 text-sm text-debit" role="alert">
        {state.error}
      </p>
      <div className="mt-6 grid w-full grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((k) => (
          <Key key={k} onClick={() => press(k)}>
            {k}
          </Key>
        ))}
        <Key onClick={() => press("back")} aria-label="Delete digit">
          <BackspaceIcon className="size-6" />
        </Key>
        <Key onClick={() => press("0")}>0</Key>
        <button
          type="submit"
          disabled={pin.length < 4 || pending}
          aria-label="Unlock"
          className="grid h-16 place-items-center rounded-2xl bg-credit text-primary-foreground transition-[opacity,transform] active:scale-95 disabled:opacity-30"
        >
          <LockSimpleOpenIcon weight="bold" className="size-6" />
        </button>
      </div>
      <style>{`@keyframes shake{0%,100%{transform:none}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}`}</style>
    </form>
  )
}

function Key(props: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="figures grid h-16 place-items-center rounded-2xl border border-rule bg-leaf text-2xl transition-[background-color,transform] active:scale-95 active:bg-secondary"
      {...props}
    />
  )
}

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "./ThemeProvider";

// Long-press the name to switch themes:
//   0–0.5s  nothing (a release here is a normal tap → home)
//   0.5s  a bar appears behind the name
//   0.5–1.5s  the other theme wipes across the bar, left to right
//   1.5s  the whole site switches; the bar (now the page colour) fades away
// Releasing before 1.5s cancels. The ThemeToggle button stays as the
// discoverable / keyboard-accessible way to switch.
const ARM_MS = 500;
const COMMIT_MS = 1500;
const FADE_MS = 300;

type Phase = "idle" | "armed" | "committed" | "fading";

const Name = () => (
	<>
		aamir jawaid<span className="name-mark__dot">.</span>
	</>
);

const NameMark = () => {
	const { toggleTheme } = useTheme();
	const [phase, setPhase] = useState<Phase>("idle");
	const [from, setFrom] = useState<"light" | "dark">("light");
	const timers = useRef<number[]>([]);
	// Set once the press has gone past a plain tap, so the release doesn't navigate.
	const suppressClick = useRef(false);

	const clearTimers = () => {
		timers.current.forEach((t) => window.clearTimeout(t));
		timers.current = [];
	};

	useEffect(() => clearTimers, []);

	const start = (e: React.PointerEvent) => {
		if (e.button !== 0 || phase === "committed" || phase === "fading") return;
		clearTimers();
		suppressClick.current = false;
		setFrom(document.documentElement.classList.contains("dark") ? "dark" : "light");
		timers.current.push(
			window.setTimeout(() => {
				suppressClick.current = true;
				setPhase("armed");
			}, ARM_MS),
			window.setTimeout(() => {
				toggleTheme();
				setPhase("committed");
				timers.current.push(
					window.setTimeout(() => setPhase("fading"), FADE_MS),
					window.setTimeout(() => setPhase("idle"), FADE_MS * 2),
				);
			}, COMMIT_MS),
		);
	};

	const cancel = () => {
		if (phase === "committed" || phase === "fading") return; // already switched; let the fade finish
		clearTimers();
		setPhase("idle");
	};

	return (
		<span className="name-mark" data-phase={phase} data-from={from}>
			<Link
				href="/"
				className="name-mark__link"
				data-text="aamir jawaid"
				draggable={false}
				onPointerDown={start}
				onPointerUp={cancel}
				onPointerLeave={cancel}
				onPointerCancel={cancel}
				onContextMenu={(e) => e.preventDefault()}
				onClick={(e) => {
					if (suppressClick.current) {
						e.preventDefault();
						suppressClick.current = false;
					}
				}}
			>
				aamir jawaid
			</Link>
			<span className="name-mark__dot" aria-hidden="true">
				.
			</span>
			<span className="name-mark__fx" aria-hidden="true">
				<Name />
				<span className="name-mark__wipe">
					<Name />
				</span>
			</span>
		</span>
	);
};

export default NameMark;

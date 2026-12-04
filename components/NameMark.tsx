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

// Whether a mouse is over the name. Module-level so it survives the header
// remounting when a click navigates to another page, which would otherwise
// drop the hover effect until the mouse moves.
let mouseInside = false;

const Name = () => (
	<>
		<span className="name-mark__under">aamir jawaid</span>
		<span className="name-mark__dot">.</span>
	</>
);

const NameMark = () => {
	const { toggleTheme } = useTheme();
	const [phase, setPhase] = useState<Phase>("idle");
	const [from, setFrom] = useState<"light" | "dark">("light");
	// Drives the underline + dot hop. Hover for mice, press for touch, since
	// touch screens never get :hover.
	const [active, setActive] = useState(false);
	// Restored on mount after a navigation: show it without replaying.
	const [instant, setInstant] = useState(false);
	const ref = useRef<HTMLSpanElement>(null);
	const timers = useRef<number[]>([]);
	// Set once the press has gone past a plain tap, so the release doesn't navigate.
	const suppressClick = useRef(false);

	const clearTimers = () => {
		timers.current.forEach((t) => window.clearTimeout(t));
		timers.current = [];
	};

	useEffect(() => clearTimers, []);

	useEffect(() => {
		if (!mouseInside) return;
		setActive(true);
		setInstant(true);
		// The name may have landed somewhere else on the new page; check on the
		// first mouse move whether it's still under the pointer.
		const check = (e: PointerEvent) => {
			if (e.pointerType !== "mouse") return;
			if (!ref.current?.contains(e.target as Node)) {
				mouseInside = false;
				setActive(false);
			}
			setInstant(false);
			document.removeEventListener("pointermove", check);
		};
		document.addEventListener("pointermove", check);
		return () => document.removeEventListener("pointermove", check);
	}, []);

	const enter = (e: React.PointerEvent) => {
		if (e.pointerType !== "mouse") return;
		mouseInside = true;
		setActive(true);
	};

	const leave = (e: React.PointerEvent) => {
		if (e.pointerType === "mouse") mouseInside = false;
		setInstant(false);
		setActive(false);
		cancel();
	};

	const release = (e: React.PointerEvent) => {
		if (e.pointerType !== "mouse") setActive(false);
		cancel();
	};

	const start = (e: React.PointerEvent) => {
		if (e.pointerType !== "mouse") {
			setInstant(false);
			setActive(true);
		}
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
		<span
			ref={ref}
			className="name-mark"
			data-phase={phase}
			data-from={from}
			data-active={active || undefined}
			data-instant={instant || undefined}
		>
			<Link
				href="/"
				className="name-mark__link"
				data-text="aamir jawaid"
				draggable={false}
				onPointerEnter={enter}
				onPointerDown={start}
				onPointerUp={release}
				onPointerLeave={leave}
				onPointerCancel={leave}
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

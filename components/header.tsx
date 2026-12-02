import cn from "classnames";
import Link from "next/link";
import { useRouter } from "next/router";

const NAV = [
	{ href: "/", label: "Posts", match: (p: string) => p === "/" || p.startsWith("/posts") },
	{ href: "/til", label: "TIL", match: (p: string) => p.startsWith("/til") },
	{ href: "/links", label: "Links", match: (p: string) => p.startsWith("/links") },
];

const Header = () => {
	const { pathname } = useRouter();
	return (
		<header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 pt-8">
			<h2 className="text-2xl md:text-4xl font-bold tracking-tight md:tracking-tighter leading-tight text-stone-900 dark:text-stone-100">
				<Link href="/" className="name-mark__link" data-text="aamir jawaid">
					aamir jawaid
				</Link>
				<span className="name-mark__dot" aria-hidden="true">
					.
				</span>
			</h2>
			<nav className="flex gap-5 text-base md:text-lg">
				{NAV.map(({ href, label, match }) => {
					const active = match(pathname);
					return (
						<Link
							key={href}
							href={href}
							aria-current={active ? "page" : undefined}
							className={cn(
								"underline-offset-[5px] transition-colors",
								active
									? "text-stone-900 dark:text-stone-100 underline decoration-2"
									: "text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100",
							)}
						>
							{label}
						</Link>
					);
				})}
			</nav>
		</header>
	);
};

export default Header;

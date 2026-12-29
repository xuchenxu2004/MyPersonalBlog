<script lang="ts">
import Icon from "@iconify/svelte";
import { onMount } from "svelte";

import I18nKey from "../../../i18n/i18nKey";
import { i18n } from "../../../i18n/translation";
import { navigateToPage } from "../../../utils/navigation-utils";
import { panelManager } from "../../../utils/panel-manager.js";
import {
	checkIsHomePage,
	generatePostItems,
	generateTOCItems,
	getTOCConfig,
	type PostItem,
	updateActiveHeading as currentHeading,
	type TOCItem,
} from "./hooks/useMobileTOC";
import { scrollToHeading as scrollToHeadingUtil } from "./utils/toc-utils";

let tocItems: TOCItem[] = $state([]);
let postItems: PostItem[] = $state([]);
let activeId = $state("");
let isHomePage = $state(false);

let panel: HTMLDivElement;
let trigger: HTMLButtonElement;
let expanded = $state(false);
let initializing = false;
let swupListenersRegistered = $state(false);

const updateActiveHeading = () => {
	if (expanded) activeId = currentHeading(tocItems);
};

const closePanel = () => {
	trigger.focus({ preventScroll: true });
	void panelManager.closePanel("mobile-toc-panel");
};

const togglePanel = async () => {
	if (expanded) return closePanel();
	init();
	activeId = currentHeading(tocItems);
	await panelManager.togglePanel("mobile-toc-panel", true);
	if (!expanded) return;

	// Keep the article in place while revealing the current row in the menu.
	const target = panel.querySelector<HTMLElement>("[aria-current], .post-item") ?? panel.querySelector("button");
	if (!target) return;
	const gap = target.getBoundingClientRect().top - panel.getBoundingClientRect().top;
	if (gap < (panel.querySelector(".toc-header")?.clientHeight ?? 0) || gap + target.offsetHeight > panel.clientHeight) {
		panel.scrollTop += gap - (panel.clientHeight - target.offsetHeight) / 2;
	}
	target.focus({ preventScroll: true });
};

const handleKeydown = (event: KeyboardEvent) => {
	if (expanded && event.key === "Escape") {
		event.preventDefault();
		closePanel();
	}
};

const backToTop = () => {
	closePanel();
	window.scrollTo({
		top: 0,
		behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
	});
};

const scrollToHeading = (id: string) => {
	void panelManager.closePanel("mobile-toc-panel");
	scrollToHeadingUtil(id);
};

const navigateToPost = (url: string) => {
	void panelManager.closePanel("mobile-toc-panel");
	navigateToPage(url);
};

const setupSwupListeners = () => {
	if (
		typeof window !== "undefined" &&
		(
			window as unknown as {
				swup?: {
					hooks: {
						on: (event: string, cb: () => void) => void;
						off: (event: string) => void;
					};
				};
			}
		).swup &&
		!swupListenersRegistered
	) {
		const swup = (
			window as unknown as {
				swup: {
					hooks: { on: (event: string, cb: () => void) => void };
				};
			}
		).swup;

		swup.hooks.on("page:view", () => {
			setTimeout(() => init(), 200);
		});

		swupListenersRegistered = true;
	} else if (!swupListenersRegistered) {
		window.addEventListener("popstate", () => {
			setTimeout(init, 200);
		});
		swupListenersRegistered = true;
	}
};

const checkSwupAvailability = () => {
	if (typeof window !== "undefined") {
		const w = window as unknown as {
			swup?: {
				hooks: {
					on: (event: string, cb: () => void) => void;
					off: (event: string) => void;
				};
			};
		};
		if (w.swup) {
			setupSwupListeners();
		} else {
			const checkSwup = () => {
				if (w.swup) {
					setupSwupListeners();
					document.removeEventListener("swup:enable", checkSwup);
				}
			};

			document.addEventListener("swup:enable", checkSwup);
			setTimeout(() => {
				if (w.swup) {
					setupSwupListeners();
					document.removeEventListener("swup:enable", checkSwup);
				}
			}, 1000);
		}
	}
};

const init = () => {
	if (initializing) {
		return;
	}
	initializing = true;

	isHomePage = checkIsHomePage();
	checkSwupAvailability();

	if (isHomePage) {
		tocItems = [];
		postItems = generatePostItems();
	} else {
		const config = getTOCConfig();
		tocItems = generateTOCItems(config);
		postItems = [];
		updateActiveHeading();
	}

	initializing = false;
};

onMount(() => {
	// The shared manager can also close this menu via outside clicks or another panel.
	const observer = new MutationObserver(() => {
		expanded = !panel.classList.contains("float-panel-closed");
	});
	observer.observe(panel, { attributes: true, attributeFilter: ["class"] });
	window.addEventListener("keydown", handleKeydown);
	const timer = setTimeout(init, 100);
	window.addEventListener("scroll", updateActiveHeading, {
		passive: true,
	});

	return () => {
		observer.disconnect();
		clearTimeout(timer);
		window.removeEventListener("keydown", handleKeydown);
		window.removeEventListener("scroll", updateActiveHeading);

		const w = window as unknown as {
			swup?: {
				hooks: {
					on: (event: string, cb: () => void) => void;
					off: (event: string) => void;
				};
			};
		};
		if (w.swup) {
			w.swup.hooks.off("page:view");
		}

		swupListenersRegistered = false;
	};
});

if (typeof window !== "undefined") {
	(window as unknown as { mobileTOCInit?: () => void }).mobileTOCInit = init;
}

const getLevelPadding = (level: number): string => {
	const base = "12px";
	const levelPadding: Record<number, string> = {
		1: "12px",
		2: "28px",
		3: "36px",
		4: "44px",
		5: "52px",
		6: "52px",
	};
	return levelPadding[level] || base;
};

const getActivePadding = (level: number): string => {
	const activePadding: Record<number, string> = {
		1: "9px",
		2: "25px",
		3: "33px",
		4: "41px",
		5: "49px",
		6: "49px",
	};
	return activePadding[level] || "9px";
};
</script>

<button
	onclick={togglePanel}
	bind:this={trigger}
	aria-label={i18n(isHomePage ? I18nKey.postList : I18nKey.tableOfContents)}
	aria-expanded={expanded}
	aria-controls="mobile-toc-panel"
	id="mobile-toc-switch"
	class="btn-plain scale-animation rounded-lg h-11 w-11 active:scale-90 lg:hidden! theme-switch-btn"
>
	<Icon icon="material-symbols:format-list-bulleted" class="text-[1.25rem]" />
</button>

<div
	bind:this={panel}
	inert={!expanded}
	id="mobile-toc-panel"
	class="float-panel float-panel-closed mobile-toc-panel absolute md:w-[20rem] w-[calc(100vw-2rem)] top-20 left-4 md:left-[unset] right-4 shadow-2xl rounded-2xl p-4"
>
	<div class="toc-header flex items-center gap-2 mb-2">
		<h3 class="text-lg font-bold text-(--primary)">
			{isHomePage
				? i18n(I18nKey.postList)
				: i18n(I18nKey.tableOfContents)}
		</h3>
		<button onclick={backToTop} class="btn-plain rounded-lg ml-auto px-2 text-sm">
			回到顶部
		</button>
		<button
			onclick={togglePanel}
			aria-label={i18n(I18nKey.announcementClose)}
			class="btn-plain rounded-lg h-11 w-11 active:scale-90 theme-switch-btn"
		>
			<Icon icon="material-symbols:close" class="text-[1rem]" />
		</button>
	</div>

	{#if isHomePage}
		{#if postItems.length === 0}
			<div class="text-center py-8 text-black/50 dark:text-white/50">
				<Icon
					icon="material-symbols:article-outline"
					class="text-2xl mb-2"
				/>
				<p>暂无文章</p>
			</div>
		{:else}
			<div class="post-content">
				{#each postItems as post}
					<button
						onclick={() => navigateToPost(post.url)}
						class="post-item"
					>
						<div class="post-title">
							{#if post.pinned}
								<Icon icon="mdi:pin" class="pinned-icon" />
							{/if}
							{post.title}
						</div>
						{#if post.category}
							<div class="post-category">{post.category}</div>
						{/if}
					</button>
				{/each}
			</div>
		{/if}
	{:else if tocItems.length === 0}
		<div class="text-center py-8 text-black/50 dark:text-white/50">
			<p>{i18n(I18nKey.tocEmpty)}</p>
		</div>
	{:else}
		<div class="toc-content">
			{#each tocItems as item}
				<button
					onclick={() => scrollToHeading(item.id)}
					class="toc-item level-{item.level}"
					aria-current={activeId === item.id ? "location" : undefined}
					class:active={activeId === item.id}
					style="padding-left: {activeId === item.id
						? getActivePadding(item.level)
						: getLevelPadding(item.level)}"
				>
					{#if item.level === 1}
						<span class="badge">{item.badge}</span>
					{:else if item.level === 2}
						<span class="dot-square"></span>
					{:else}
						<span class="dot-small"></span>
					{/if}
					<span class="toc-text">{item.text}</span>
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.mobile-toc-panel {
		max-height: calc(100vh - 120px);
		max-height: calc(100dvh - 120px);
		overscroll-behavior: contain;
		overflow-y: auto;
		background: var(--card-bg);
		border: 1px solid var(--line-color);
		backdrop-filter: blur(10px);
	}

	.toc-header {
		position: sticky;
		top: -1rem;
		margin-top: -1rem;
		padding-block: .5rem;
		background: var(--card-bg);
		z-index: 1;
	}

	.toc-header button {
		min-width: 44px;
		min-height: 44px;
	}

	:global(.theme-switch-btn)::before {
		transition:
			transform 75ms ease-out,
			background-color 0ms !important;
	}

	.toc-content,
	.post-content {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.post-content {
		gap: 4px;
	}

	.toc-item {
		display: flex;
		align-items: center;
		width: 100%;
		text-align: left;
		min-height: 44px;
		padding: 8px 12px;
		border-radius: 8px;
		transition: all 0.2s ease;
		border: none;
		background: transparent;
		cursor: pointer;
		color: rgba(0, 0, 0, 0.75);
		font-size: 0.9rem;
		line-height: 1.4;
	}

	:global(.dark) .toc-item {
		color: rgba(255, 255, 255, 0.75);
	}

	.toc-item:hover {
		background: var(--btn-plain-bg-hover);
		color: var(--primary);
	}

	.toc-item.active {
		background: var(--btn-plain-bg-active);
		color: var(--primary);
		font-weight: 600;
		border-left: 3px solid var(--primary);
	}

	.toc-item.level-1 {
		font-weight: 600;
		font-size: 1rem;
		gap: 8px;
	}

	.toc-item.level-2 {
		gap: 6px;
	}

	.toc-item.level-3,
	.toc-item.level-4 {
		font-size: 0.85rem;
		gap: 6px;
	}

	.toc-item.level-4 {
		font-size: 0.8rem;
	}

	.toc-item.level-5,
	.toc-item.level-6 {
		font-size: 0.75rem;
		color: rgba(0, 0, 0, 0.5);
		gap: 6px;
	}

	:global(.dark) .toc-item.level-5,
	:global(.dark) .toc-item.level-6 {
		color: rgba(255, 255, 255, 0.5);
	}

	.badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 20px;
		height: 20px;
		padding: 0 4px;
		border-radius: 6px;
		background: var(--toc-badge-bg);
		color: var(--btn-content);
		font-size: 0.8rem;
		font-weight: 600;
		flex-shrink: 0;
		line-height: 1;
	}

	.dot-square {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 2px;
		background: var(--toc-badge-bg);
		flex-shrink: 0;
	}

	.dot-small {
		display: inline-block;
		width: 6px;
		height: 6px;
		border-radius: 2px;
		background: rgba(0, 0, 0, 0.05);
		flex-shrink: 0;
	}

	:global(.dark) .dot-small {
		background: rgba(255, 255, 255, 0.1);
	}

	.toc-text {
		display: block;
		overflow-wrap: anywhere;
		white-space: normal;
		flex: 1;
	}

	.post-item {
		display: block;
		width: 100%;
		text-align: left;
		padding: 12px;
		border-radius: 8px;
		transition: all 0.2s ease;
		border: 1px solid var(--line-color);
		background: transparent;
		cursor: pointer;
	}

	.post-item:hover {
		background: var(--btn-plain-bg-hover);
		border-color: var(--primary);
		transform: translateY(-1px);
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
	}

	.post-title {
		font-size: 0.9rem;
		font-weight: 600;
		color: rgba(0, 0, 0, 0.75);
		margin-bottom: 4px;
		line-height: 1.4;
		overflow-wrap: anywhere;
		white-space: normal;
	}

	:global(.dark) .post-title {
		color: rgba(255, 255, 255, 0.75);
	}

	.post-category {
		font-size: 0.75rem;
		color: rgba(0, 0, 0, 0.5);
		overflow-wrap: anywhere;
		white-space: normal;
	}

	:global(.dark) .post-category {
		color: rgba(255, 255, 255, 0.5);
	}

	:global(.pinned-icon) {
		display: inline;
		color: var(--primary);
		font-size: 1.25rem;
		margin-right: 0.5rem;
		transform: translateY(-0.125rem);
		vertical-align: middle;
	}

	.post-item:hover .post-title {
		color: var(--primary);
	}

	.post-item:hover .post-category {
		color: rgba(0, 0, 0, 0.75);
	}

	:global(.dark) .post-item:hover .post-category {
		color: rgba(255, 255, 255, 0.75);
	}

	.mobile-toc-panel::-webkit-scrollbar {
		width: 4px;
	}

	.mobile-toc-panel::-webkit-scrollbar-track {
		background: transparent;
	}

	.mobile-toc-panel::-webkit-scrollbar-thumb {
		background: var(--line-color);
		border-radius: 2px;
	}

	.mobile-toc-panel::-webkit-scrollbar-thumb:hover {
		background: var(--text-color-25);
	}
</style>

/**
 * MobileTOC 自定义钩子
 * 处理移动端目录的状态管理和交互逻辑
 */

import { extractHeadings, generateTOCItems as buildItems } from "../utils/toc-utils";

export interface TOCItem {
	id: string;
	text: string;
	level: number;
	badge?: string;
}

export interface PostItem {
	title: string;
	url: string;
	category?: string;
	pinned?: boolean;
}

export interface TOCConfig {
	useJapaneseBadge: boolean;
	depth: number;
}

/**
 * 生成目录项
 */
export function generateTOCItems(config: TOCConfig): TOCItem[] {
	const items = buildItems(extractHeadings("#swup-container"), config);
	return items.map((item) => ({ ...item, level: item.depth + 1 }));
}

/**
 * 生成文章列表项（首页使用）
 */
export function generatePostItems(): PostItem[] {
	const postCards = document.querySelectorAll("#post-list-container .entry-row");
	const items: PostItem[] = [];

	postCards.forEach((card) => {
		const titleLink = card.querySelector('a.entry-title');
		const categoryLink = card.querySelector('.post-meta a.link-lg');
		const pinnedIcon = titleLink?.querySelector('svg[data-icon="mdi:pin"]');

		if (titleLink) {
			const href = titleLink.getAttribute("href");
			const title = titleLink.textContent?.replace(/\s+/g, " ").trim() || "";
			const category = categoryLink?.textContent?.trim() || "";
			const pinned = !!pinnedIcon;

			if (href && title) {
				items.push({ title, url: href, category, pinned });
			}
		}
	});

	return items;
}

/**
 * 检查是否为首页
 */
export function checkIsHomePage(): boolean {
	const pathname = window.location.pathname;
	return pathname === "/" || pathname === "" || /^\/\d+\/?$/.test(pathname);
}

/**
 * 更新活动标题（基于滚动位置）
 */
export function updateActiveHeading(items: TOCItem[]): string {
	let active = items[0]?.id ?? "";
	for (const item of items) {
		const heading = document.getElementById(item.id);
		if (!heading) continue;
		if (heading.getBoundingClientRect().top > 82) break;
		active = item.id;
	}
	return active;
}

/**
 * 获取 TOC 配置
 */
export function getTOCConfig(): TOCConfig {
	return {
		useJapaneseBadge: window.siteConfig?.toc?.useJapaneseBadge ?? false,
		depth: window.siteConfig?.toc?.depth ?? 3,
	};
}

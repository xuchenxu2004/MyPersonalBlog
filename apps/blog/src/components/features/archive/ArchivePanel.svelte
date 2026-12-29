<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { formatDateToYYYYMMDD, getPostDateParts } from "@utils/date-utils";
import { comparePublishedDatesDescending } from "@utils/post-date-utils";
import type { ArchivePanelProps, Group, Post } from "./types";

let {
	tags = $bindable([]),
	categories = $bindable([]),
	sortedPosts = [],
}: ArchivePanelProps = $props();

const params = new URLSearchParams(window.location.search);
tags = params.has("tag") ? params.getAll("tag") : [];
categories = params.has("category") ? params.getAll("category") : [];
const uncategorized = params.get("uncategorized");

const groups = $derived.by((): Group[] => groupPosts(sortedPosts));

function formatDate(date: Date, dateOnly: boolean) {
	return formatDateToYYYYMMDD(date, dateOnly).slice(5);
}

function formatTag(tagList: string[]) {
	return tagList.map((t) => `#${t}`).join(" ");
}

function groupPosts(source: Post[]) {
	let filteredPosts = source;

	if (tags.length > 0) {
		filteredPosts = filteredPosts.filter(
			(post) =>
				Array.isArray(post.data.tags) &&
				post.data.tags.some((tag) => tags.includes(tag)),
		);
	}

	if (categories.length > 0) {
		filteredPosts = filteredPosts.filter(
			(post) => post.data.category && categories.includes(post.data.category),
		);
	}

	if (uncategorized) {
		filteredPosts = filteredPosts.filter((post) => !post.data.category);
	}

	// 按发布时间倒序排序，确保不受置顶影响
	filteredPosts = filteredPosts
		.slice()
		.sort((a, b) =>
			comparePublishedDatesDescending(
				a.data.published,
				b.data.published,
				a.id,
				b.id,
			),
		);

	const grouped = filteredPosts.reduce(
		(acc, post) => {
			const year = getPostDateParts(
				post.data.published,
				post.data._publishedDateOnly,
			).year;
			if (!acc[year]) {
				acc[year] = [];
			}
			acc[year].push(post);
			return acc;
		},
		{} as Record<number, Post[]>,
	);

	const groupedPostsArray = Object.keys(grouped).map((yearStr) => ({
		year: Number.parseInt(yearStr, 10),
		posts: grouped[Number.parseInt(yearStr, 10)],
	}));

	groupedPostsArray.sort((a, b) => b.year - a.year);

	return groupedPostsArray;
}
</script>

<div class="card-base archive-list">
	{#if tags.length}
		<p class="filter-label">{formatTag(tags)}</p>
	{/if}
	{#each groups as group (group.year)}
		<section>
			<h2>
				{group.year}
				<small>
					{group.posts.length}
					{i18n(group.posts.length === 1 ? I18nKey.postCount : I18nKey.postsCount)}
				</small>
			</h2>
			{#each group.posts as post (post.id)}
				<a href={post.url || `/posts/${post.id}/`}>
					<time datetime={formatDateToYYYYMMDD(post.data.published, post.data._publishedDateOnly)}>
						{formatDate(post.data.published, post.data._publishedDateOnly)}
					</time>
					<span>
						{post.data.title}
						{#if post.data.tags?.length}
							<small>{formatTag(post.data.tags)}</small>
						{/if}
					</span>
				</a>
			{/each}
		</section>
	{:else}
		<p role="status">没有符合条件的文章。<a href="/archive/">查看全部文章</a></p>
	{/each}
</div>

<style>
	.archive-list {
		padding: 1.5rem clamp(1.1rem, 3vw, 2rem);
		color: var(--story-title);
		overflow-wrap: anywhere;
	}
	.filter-label { color: var(--primary); margin-bottom: 1rem; }
	h2 { display: flex; align-items: baseline; gap: 1rem; font-size: 1.5rem; font-weight: 650; margin-bottom: .6rem; }
	section + section { margin-top: 2rem; }
	section a {
		display: grid;
		grid-template-columns: 4.5rem 1fr;
		align-items: baseline;
		border-top: 1px solid var(--line-divider);
		padding: .95rem 0;
		line-height: 1.65;
		font-weight: 550;
	}
	time { font-variant-numeric: tabular-nums; }
	time, small { display: block; font-size: .875rem; color: var(--story-muted); font-weight: 400; }
	small { margin-top: .2rem; }
	a:hover, p a { color: var(--primary); text-decoration: underline; text-underline-offset: .18em; }
</style>

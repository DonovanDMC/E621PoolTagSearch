import type { CurrentUser, ErrorResponse, Pool, PoolResponse } from "./types";

const baseURL = "https://e621-pools.furry.cool/json";
// const baseURL = "http://websites4.containers.local:3000/json";
let started = false;
async function init() {
    if (started) {
        return;
    }
    started = true;

    if (window.location.pathname !== "/pools" && !isGallery()) {
        return;
    }

    const searchForm = getSearchForm();
    addHiddenPageInput(searchForm);
    addTagsSearch(searchForm);
    initFormListener(searchForm);
    if (searchForm.find("input[name='search[tags]']").val()) {
        reinitPagination(0);
        await reinitSearch();
    }
}

const chevronLeft = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m15 18-6-6 6-6\"/></svg>";
const chevronRight = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m9 18 6-6-6-6\"/></svg>";

// the script can be injected after DOMContentLoaded, load covers that
if (document.readyState === "complete") {
    await init();
} else {
    document.addEventListener("DOMContentLoaded", init);
    window.addEventListener("load", init);
}

function reinitPagination(pages: number) {
    $("nav.pagination").remove();
    const query = getQuery(getSearchForm());
    const page = Number(query.get("page") || getPage());
    const nav = $("<nav class=\"pagination numbered\" aria-label=\"Pagination\"></nav>");

    const pageLink = (p: number, extraClass = "") => {
        query.set("page", String(p));
        return $(`<a class="page ${extraClass}"></a>`).attr({ "href": `?${query.toString()}`, "data-page-id": p }).text(p);
    };

    if (page > 1 && pages > 0) {
        query.set("page", String(page - 1));
        nav.append($(`<a class="prev" id="paginator-prev" aria-label="Previous Page">${chevronLeft}<span>Prev</span></a>`).attr({ "href": `?${query.toString()}`, "data-page-id": page - 1 }));
    } else {
        nav.append(`<span class="prev" id="paginator-prev">${chevronLeft}<span>Prev</span></span>`);
    }
    nav.append("<div class=\"break\"></div>");

    if (pages > 0) {
        if (page > 5) {
            nav.append(pageLink(1, "first"), "<span class=\"page spacer\">…</span>");
        }
        for (let i = Math.max(1, page - 4); i < page; i++) {
            nav.append(pageLink(i));
        }
        nav.append($("<span class=\"page current\" aria-current=\"page\"></span>").text(page));
        for (let i = page + 1; i <= Math.min(pages, page + 4); i++) {
            nav.append(pageLink(i));
        }
        if (page + 4 < pages) {
            if (page + 5 < pages) {
                nav.append("<span class=\"page spacer\">…</span>");
            }
            nav.append(pageLink(pages, "last"));
        }
    }

    if (page < pages) {
        query.set("page", String(page + 1));
        nav.append($(`<a class="next" id="paginator-next" aria-label="Next Page"><span>Next</span>${chevronRight}</a>`).attr({ "href": `?${query.toString()}`, "data-page-id": page + 1 }));
    } else {
        nav.append(`<span class="next" id="paginator-next"><span>Next</span>${chevronRight}</span>`);
    }

    nav.on("click", "a[data-page-id]", async event => {
        event.preventDefault();
        const newPage = Number($(event.currentTarget).attr("data-page-id"));
        if (!isNaN(newPage)) {
            await setPage(newPage);
        }
    });
    nav.insertAfter(isGallery() ? $("section.posts-container") : $("div.pool-list"));
}

function isGallery() {
    return window.location.pathname === "/pools/gallery";
}

function getSearchForm() {
    return $(`form.simple_form.inline-form[action='${isGallery() ? "/pools/gallery" : "/pools"}']`);
}

function getTags() {
    return getSearchForm().find("input[name='search[tags]']").val() as string | undefined;
}

function listMessage(message: string) {
    if (isGallery()) {
        return $("<p></p>").text(message);
    }
    return $("<li class=\"index-list-item\"><div class=\"pl-name\"></div></li>").find("div").text(message).end();
}

async function reinitSearch() {
    const tags = getTags();
    if (!tags) {
        return;
    }

    const $list = isGallery() ? $("section.posts-container") : $("div.pool-list ul.index-list-items");
    $list.empty().append(listMessage("Loading..."));

    const perPage = await getCurrentUserPerPage();
    const pools = await search(getSearchForm());
    $list.empty();
    for (const p of pools.pools) {
        (isGallery() ? makeGalleryEntry(p) : makeSearchEntry(p, perPage)).appendTo($list);
    }
    if (pools.pools.length === 0) {
        $list.append(listMessage("No Results Found"));
    }
    reinitPagination(Math.ceil(pools.total / perPage));
}

function pad(n: number) {
    return String(n).padStart(2, "0");
}

function formatDate(date: string) {
    const d = new Date(date);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// mirrors the markup of e621's own pool list, built with text()/attr() so names can't inject html
function makeSearchEntry(pool: Pool, perPage: number) {
    const pages = Math.ceil(pool.post_ids.length / perPage);
    const li = $("<li class=\"index-list-item pool-list-item\"></li>").attr("id", `pool-${pool.id}`).addClass(`pool-category-${pool.category}`);
    const id = $("<div class=\"pl-id index-list-muted index-list-number\"><span class=\"index-list-label\">#</span></div>").append(String(pool.id));
    const name = $("<div class=\"pl-name\"></div>").append($("<a></a>").attr("href", `/pools/${pool.id}`).text(pool.name.replaceAll("_", " ")));
    if (pages > 1) {
        name.append(" ", $("<a class=\"last-page\"></a>").attr("href", `/pools/${pool.id}?page=${pages}`).text(`page ${pages}`));
    }
    const posts = $("<div class=\"pl-posts index-list-number\"><span class=\"index-list-label\"> posts</span></div>").prepend(String(pool.post_ids.length));
    const updated = $("<div class=\"pl-updated index-list-muted index-list-number\"><span class=\"index-list-label\">Updated </span></div>")
        .append($("<time></time>").attr({ datetime: pool.updated_at, title: pool.updated_at }).text(formatDate(pool.updated_at)));
    return li.append(id, name, posts, updated);
}

function previewURL(md5: string, ext: "jpg" | "webp") {
    return `https://static1.e621.net/data/preview/${md5.slice(0, 2)}/${md5.slice(2, 4)}/${md5}.${ext}`;
}

// mirrors e621's gallery thumbnails, so its PostCache picks them up for the blacklist and hover text
function makeGalleryEntry(pool: Pool) {
    const name = pool.name.replaceAll("_", " ");
    const link = $("<a class=\"thm-link\"></a>").attr("href", `/pools/${pool.id}`);
    const extra = $("<div class=\"thm-extra\"></div>").append($("<a class=\"pool-link\"></a>").attr("href", `/pools/${pool.id}`).text(name));
    const post = pool.cover_post;
    // not fetched yet, or an empty pool
    if (!post) {
        return $("<article class=\"thumbnail no-stats\"></article>").append(link.text(name), extra);
    }

    // the stream sends tags by category, the api as one list
    const tags = (Array.isArray(post.tags) ? post.tags : Object.values(post.tags).flat()).join(" ");
    const { meta, original, preview, sample } = post.files;
    const flags = (["pending", "flagged", "deleted"] as const).filter(f => post.flags[f]);
    const visible = !post.flags.deleted;
    const previewJPG = visible ? preview?.jpg ?? previewURL(meta.md5, "jpg") : "";
    const previewWebP = visible ? preview?.webp ?? previewURL(meta.md5, "webp") : "";

    const article = $("<article class=\"thumbnail blacklistable no-stats\"></article>")
        .addClass(flags)
        .toggleClass("has-parent", Boolean(post.relationships?.parent_id))
        .toggleClass("has-children", Boolean(post.has?.active_children))
        .addClass(`rating-${({ s: "safe", q: "questionable", e: "explicit" })[post.rating]}`)
        .attr({
            "data-id":             post.id,
            "data-flags":          flags.join(" "),
            "data-tags":           tags,
            "data-rating":         post.rating,
            "data-file-ext":       meta.ext,
            "data-width":          original.width,
            "data-height":         original.height,
            "data-size":           meta.size,
            "data-created-at":     JSON.stringify(post.created_at),
            "data-uploader":       post.uploader_name ?? "",
            "data-uploader-id":    post.uploader_id ?? "",
            "data-score":          post.stats.score.total,
            "data-fav-count":      post.stats.fav_count,
            "data-is-favorited":   "false",
            "data-vote":           "0",
            "data-comment-count":  post.stats.comment_count,
            "data-pools":          post.pools.join(" "),
            "data-md5":            meta.md5,
            "data-preview-url":    previewJPG,
            "data-preview-webp":   previewWebP,
            "data-sample-url":     visible ? sample?.jpg ?? original.url ?? "" : "",
            "data-file-url":       visible ? original.url ?? "" : "",
            "data-preview-width":  preview?.width ?? "",
            "data-preview-height": preview?.height ?? ""
        });
    if (meta.duration) {
        article.attr("data-duration", meta.duration);
    }

    link.attr({
        "data-hover-text": `Rating: ${post.rating}\nID: ${post.id}\nDate: ${post.created_at}\nStatus: ${flags[0] ?? "active"}\nScore: ${post.stats.score.total}\n\n${tags}`,
        "data-file-ext":   meta.ext
    });
    if (visible) {
        link.append($("<picture></picture>").append(
            $("<source type=\"image/webp\">").attr("srcset", previewWebP),
            $("<source type=\"image/jpeg\">").attr("srcset", previewJPG),
            $("<img>").attr({ src: previewJPG, alt: `post #${post.id}` })
        ));
    } else {
        link.text(name);
    }
    return article.append(link, extra);
}

async function getCurrentUser() {
    const r = await GM.xmlHttpRequest({
        method: "GET",
        url:    "https://e621.net/users/upload_limit.json"
    });
    if (r.status !== 200) {
        return null;
    }
    return JSON.parse(r.responseText) as CurrentUser;
}

async function getCurrentUserPerPage() {
    const current = await GM.getValue<[per_page: number, expiry: number]>("per_page");
    if (current && current[1] > Date.now()) {
        return current[0];
    }
    const per_page = await getCurrentUser().then(u => u?.per_page || 75);
    await GM.setValue("per_page", [per_page, Date.now() + 1000 * 60 * 60 * 24]);
    return per_page;
}

function addHiddenPageInput($form: JQuery<HTMLElement>) {
    const page = getPage();
    const input = $("<input type=\"hidden\" name=\"page\">");
    input.val(page);
    input.appendTo($form);
}

function addTagsSearch($form: JQuery<HTMLElement>) {
    const div = $("<div class=\"input string optional search_tags\"><label class=\"string optional\" for=\"search_tags\">Tags</label><input id=\"search_tags\" class=\"string optional ui-autocomplete-input\" data-autocomplete=\"tag-query\" type=\"text\" name=\"search[tags]\" autocomplete=\"off\"></div>");
    if (window.location.search) {
        const tags = new URLSearchParams(window.location.search).get("search[tags]");
        if (tags) {
            div.find("input").val(tags);
            showSearch();
        }
    }
    div.insertAfter($form.find("div.search_creator_name"));
}

function initFormListener($form: JQuery<HTMLElement>) {
    $form.on("submit", async event => {
        const $target = $(event.target);
        const tags = $target.find("input[name='search[tags]']")?.val() as string;
        if (!tags) {
            return;
        }
        event.preventDefault();

        $target.find("input[name='page']").val(1);
        await reinitSearch();
    });
}

function getQuery($form: JQuery<HTMLElement>) {
    const q = new URLSearchParams();
    $form.find("input,select").each((_, e) => {
        const $e = $(e);
        if ($e.attr("name") !== "commit" && $e.val()) {
            q.append($e.attr("name") as string, $e.val() as string);
        }
    });
    return q;
}

async function search($form: JQuery<HTMLElement>) {
    const q = getQuery($form);
    q.set("limit", String(await getCurrentUserPerPage()));
    const request = new URLSearchParams(q);
    if (isGallery()) {
        request.set("cover", "1");
    }
    const r = await GM.xmlHttpRequest({
        method: "GET",
        url:    `${baseURL}?${request.toString()}`
    });
    if (r.status !== 200) {
        const json = JSON.parse(r.responseText) as ErrorResponse;
        Danbooru.error(`Failed to fetch pools: ${json.message} (${json.code ?? "no code"})`);
        return { pools: [], total: 0 } satisfies PoolResponse;
    }
    const json = JSON.parse(r.responseText) as PoolResponse;
    $form.find("input[type=submit]").removeAttr("disabled");
    window.history.replaceState(null, document.title, `?${q.toString()}`);
    return json;
}

function getPage() {
    return Number(new URLSearchParams(window.location.search).get("page") ?? "1");
}

async function setPage(page: number) {
    const query = new URLSearchParams(window.location.search);
    query.set("page", String(page));
    window.history.replaceState(null, document.title, `?${query.toString()}`);
    const $form = getSearchForm();
    $form.find("input[name='page']").val(page);
    reinitPagination(0);
    await reinitSearch();
}

function showSearch() {
    const $searchForm = $("#searchform");
    const $searchShow = $("#search-form-show-link");
    const $searchHide = $("#search-form-hide-link");
    if ($searchForm.length !== 0 && $searchForm.is(":hidden")) {
        $searchForm.fadeIn("fast");
        $searchShow.hide();
        $searchHide.show();
    }
}

/* function hideSearch() {
    const $searchForm = $("#searchform");
    const $searchShow = $("#search-form-show-link");
    const $searchHide = $("#search-form-hide-link");
    if ($searchForm.length !== 0 && $searchForm.is(":visible")) {
        $searchForm.fadeOut("fast");
        $searchShow.show();
        $searchHide.hide();
    }
} */

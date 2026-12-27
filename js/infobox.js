
const WikiInfobox = {

    async fetchJSON(path) {
        const response = await fetch(path);

        if (!response.ok) {
            return null;
        }

        return response.json();
    },

    renderValue(value, articles) {

        if (Array.isArray(value)) {
            return value.map(item =>
                this.renderValue(item, articles)
            ).join("<br>");
        }

        const container = document.createElement("div");

        container.textContent = String(value);

        WikiMarkdown.renderLinks(container, articles);

        return container.innerHTML;
    },

    async render(article, articles) {

        const container = document.getElementById(
            "article-infobox"
        );

        if (!container) return;

        container.hidden = true;
        container.replaceChildren();

        try {

            const template = await this.fetchJSON(
               "templates/" +
               encodeURIComponent(article.type) +
               ".json"
            );

            const data = article.infobox || {};

            if (!template || !Object.keys(data).length) return;

            const header = document.createElement("div");

            header.className = "infobox-header";

            const title = document.createElement("h3");

            title.textContent = data.title || article.title;

            header.append(title);

            if (data.subtitle) {

                const subtitle = document.createElement("div");

                subtitle.className = "infobox-subtitle";
                subtitle.textContent = data.subtitle;

                header.append(subtitle);
            }

            container.append(header);

            if (data.image) {

                const figure = document.createElement("figure");

                figure.className = "infobox-image";

                const image = document.createElement("img");

                image.alt = data.title || article.title;

if (
    typeof data.image === "string" &&
    data.image.startsWith("media:")
) {

    const mediaId = data.image.slice(6);

    image.hidden = true;

    WikiMedia.mount(image, mediaId).catch(error => {

        console.warn("Illustration inaccessible :", error.message);

        image.hidden = true;

        figure.hidden = true;
    });

} else {

    image.src = data.image;
}

                figure.append(image);

                if (data.caption) {

                    const caption = document.createElement(
                        "figcaption"
                    );

                    caption.textContent = data.caption;

                    figure.append(caption);
                }

                container.append(figure);
            }

            if (data.offices?.length) {

                this.addSection(container, "Fonctions");

                data.offices.forEach(office => {

                    const block = document.createElement("div");

                    block.className = "infobox-office";

                    block.innerHTML = `
                        <div class="office-title">
                            ${this.renderValue(
                                office.title, articles
                            )}
                        </div>

                        <div class="office-period">
                            ${this.renderValue(
                                office.period || "", articles
                            )}
                        </div>

                        <div class="office-succession">

                            <div>
                                <small>Prédécesseur</small>
                                ${this.renderValue(
                                    office.predecessor || "—",
                                    articles
                                )}
                            </div>

                            <div>
                                <small>Successeur</small>
                                ${this.renderValue(
                                    office.successor || "—",
                                    articles
                                )}
                            </div>

                        </div>
                    `;

                    container.append(block);
                });
            }

            for (const section of template.sections || []) {

                const fields = Object.entries(
                    section.fields
                ).filter(([key]) => {

                    const value = data.fields?.[key];

                    return value !== undefined &&
                        value !== null &&
                        value !== "" &&
                        !(Array.isArray(value) &&
                            value.length === 0);
                });

                if (!fields.length) continue;

                this.addSection(container, section.title);

                const table = document.createElement("table");

                table.className = "infobox-table";

                for (const [key, label] of fields) {

                    const row = document.createElement("tr");

                    const heading = document.createElement("th");

                    heading.textContent = label;
                    heading.scope = "row";

                    const value = document.createElement("td");

                    value.innerHTML = this.renderValue(
                        data.fields[key],
                        articles
                    );

                    row.append(heading, value);
                    table.append(row);
                }

                container.append(table);
            }

            container.hidden = false;

        } catch (error) {

            console.warn("Infobox indisponible :", error);

            container.hidden = true;
        }
    },

    addSection(container, title) {

        const heading = document.createElement("div");

        heading.className = "infobox-section";
        heading.textContent = title;

        container.append(heading);
    }
};

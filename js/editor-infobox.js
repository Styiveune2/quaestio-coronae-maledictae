
/* ==========================================
   TABVLAE ENCYCLOPAEDICAE
   Editeur dynamique d'infoboxes
   ========================================== */

const WikiInfoboxEditor = {

    type: null,
    template: null,

    mode: "standard",

    templates: new Map(),
    drafts: new Map(),

    articles: [],

    offices: [],

    enabled: false,
    ready: false,
    loading: false,

    requestId: 0,

    previewTimer: null,
    previewRunning: false,
    previewPending: false,

    field(id) {

        return document.getElementById(id);

    },

    async init() {

        const profile = await WikiAuth.getProfile();

        if (profile?.role !== "admin") return;

        this.bindEvents();

        await this.changeType();

        this.ready = true;

        try {

            this.articles =
                await WikiRepository.getArticles();

        } catch (error) {

            console.error(
                "Chargement des liens encyclopédiques :",
                error
            );

        }

        this.schedulePreview();

    },

    /* ======================================
       EVENEMENTS
       ====================================== */

    bindEvents() {

        this.field("article-type")
            .addEventListener("change", () => {

                this.changeType();

            });

        this.field("infobox-enabled")
            .addEventListener("change", event => {

                this.enabled = event.target.checked;

                this.field("infobox-editor")
                    .hidden = !this.enabled;

                WikiEditor.dirty = true;

                this.schedulePreview();

            });

        this.field("infobox-editor")
            .addEventListener("input", () => {

                this.schedulePreview();

            });

        this.field("article-title")
            .addEventListener("input", () => {

                this.schedulePreview();

            });

        this.field("infobox-add-office")
            .addEventListener("click", () => {

                this.addOffice();

            });

    },

    /* ======================================
       CHARGEMENT DES MODELES
       ====================================== */

    async loadTemplate(type) {

        if (this.templates.has(type)) {

            return this.templates.get(type);

        }

        const allowed = [

            "personnage",
            "fonction",
            "institution",
            "objet",
            "evenement",
            "document"

        ];

        if (!allowed.includes(type)) {

            throw new Error(
                "Modèle d'infobox inconnu."
            );

        }

        const response = await fetch(

            "templates/" +
            encodeURIComponent(type) +
            ".json"

        );

        if (!response.ok) {

            throw new Error(
                "Impossible de charger le modèle " +
                type
            );

        }

        const template = await response.json();

        if (!Array.isArray(template.sections)) {

            throw new Error(
                "Structure du modèle invalide."
            );

        }

        this.templates.set(type, template);

        return template;

    },

    async changeType() {

        const request = ++this.requestId;

        if (this.type && this.template) {

            this.drafts.set(this.type, {

                enabled: this.enabled,
                data: this.collectFields()

            });

        }

        const type =
            this.field("article-type").value;

        this.type = type;
        this.template = null;

        this.mode = "standard";

        this.field("infobox-customize").hidden = true;

        this.enabled = false;
        this.loading = true;

        const toggle =
            this.field("infobox-enabled");

        toggle.checked = false;
        toggle.disabled = true;

        this.field("infobox-editor").hidden = true;

        this.field("infobox-error").hidden = true;

        this.field("infobox-dynamic-fields")
            .replaceChildren();

        this.field("infobox-offices")
            .replaceChildren();

        this.offices = [];

        this.field("infobox-title").value = "";
        this.field("infobox-subtitle").value = "";
        this.field("infobox-caption").value = "";
        this.field("infobox-image").value = "";

        WikiMediaPicker.refreshInfobox();

        this.field("infobox-description")
            .textContent = "Chargement du modèle...";

        try {

           const template = type === "libre"
               ? {
                   label: "Infobox personnalisée",
                   sections: []
                }
                : await this.loadTemplate(type);

            if (request !== this.requestId) return;

            this.template = template;

if (type === "libre") {

    this.renderCustomFields([]);

} else {

    this.renderFields();

}

            this.field("infobox-offices-section")
                .hidden = type !== "personnage";

            this.field("infobox-description")
                .textContent =
                    "Modèle sélectionné : " +
                    (template.label || type);

            toggle.disabled = false;

            const draft = this.drafts.get(type);

            if (draft) {

                this.populate(draft.data);

                this.enabled = draft.enabled;

                toggle.checked = draft.enabled;

                this.field("infobox-editor")
                    .hidden = !draft.enabled;

            }

            this.schedulePreview();

        } catch (error) {

            if (request !== this.requestId) return;

            console.error(error);

            this.field("infobox-description")
                .textContent =
                    "Erreur de chargement du modèle.";

            this.showError(error.message);

        } finally {

            if (request === this.requestId) {

                this.loading = false;

            }

        }

    },

    /* ======================================
       CHAMPS DYNAMIQUES
       ====================================== */

    renderFields() {

        const container =
            this.field("infobox-dynamic-fields");

        container.replaceChildren();
        this.mode = "standard";

        const customize =
            this.field("infobox-customize");

        customize.hidden = false;

        customize.onclick = () => {

        this.customizeTemplate();

        };

        this.template.sections.forEach(section => {

            const heading =
                document.createElement("h3");

            heading.textContent = section.title;

            container.append(heading);

            Object.entries(section.fields || {})
                .forEach(([key, label]) => {

                    const fieldId =
                        "infobox-field-" + key;

                    const fieldLabel =
                        document.createElement("label");

                    fieldLabel.htmlFor = fieldId;

                    fieldLabel.textContent = label;

                    const input =
                        document.createElement("textarea");

                    input.id = fieldId;

                    input.rows = 2;

                    input.dataset.infoboxField = key;

                    input.placeholder = label;

                    container.append(

                        fieldLabel,
                        input

                    );

                });

        });

    },

    /* ======================================
       FONCTIONS ET TITULATURES
       ====================================== */

    /* ==========================================
   TABVLA LIBERA
   Editeur d'infobox personnalisé
   ========================================== */

customizeTemplate() {

    if (!this.template) return;

    const data = this.collectFields();

    const sections = this.template.sections.map(section => ({

        label: section.title,

        fields: Object.entries(
            section.fields || {}
        ).map(([key, label]) => ({

            label: label,

            value: data.fields[key] || ""

        }))

    }));

    this.renderCustomFields(sections);

    this.changed();

},

readCustomSections() {

    const container =
        this.field("infobox-dynamic-fields");

    return Array.from(

        container.querySelectorAll(
            ".custom-infobox-section"
        )

    ).map(section => ({

        label: section.querySelector(
            ".custom-section-title"
        ).value.trim(),

        fields: Array.from(

            section.querySelectorAll(
                ".custom-infobox-field"
            )

        ).map(field => {

            const text = field.querySelector(
                ".custom-field-value"
            ).value.trim();

            const value = text.includes("\n")

                ? text.split("\n")
                    .map(line => line.trim())
                    .filter(Boolean)

                : text;

            return {

                label: field.querySelector(
                    ".custom-field-label"
                ).value.trim(),

                value: value

            };

        })

    }));

},

renderCustomFields(sections = []) {

    this.mode = "custom";

    this.field("infobox-customize").hidden = true;

    const container =
        this.field("infobox-dynamic-fields");

    container.replaceChildren();

    const list = document.createElement("div");

    list.className = "custom-infobox-sections";

    const button = (label, action, className = "") => {

        const element =
            document.createElement("button");

        element.type = "button";

        element.className =
            "editor-button " + className;

        element.textContent = label;

        element.onclick = action;

        return element;

    };

    const move = (element, direction) => {

        const parent = element.parentElement;

        if (direction === -1) {

            const previous =
                element.previousElementSibling;

            if (!previous) return;

            parent.insertBefore(
                element,
                previous
            );

        } else {

            const next =
                element.nextElementSibling;

            if (!next) return;

            parent.insertBefore(
                next,
                element
            );

        }

        this.changed();

    };

    const addSection = (section = {}) => {

        const card =
            document.createElement("section");

        card.className =
            "custom-infobox-section";

        const header =
            document.createElement("div");

        header.className =
            "custom-section-header";

        const title =
            document.createElement("input");

        title.type = "text";

        title.className =
            "custom-section-title";

        title.placeholder =
            "Nom de la rubrique";

        title.setAttribute(
            "aria-label",
            "Nom de la rubrique"
        );

        title.value = section.label || "";

        header.append(

            title,

            button("↑", () => move(card, -1)),

            button("↓", () => move(card, 1)),

            button("Supprimer", () => {

                if (!window.confirm(
                    "Supprimer cette rubrique " +
                    "et tous ses champs ?"
                )) return;

                card.remove();

                this.changed();

            }, "custom-danger")

        );

        const fields =
            document.createElement("div");

        fields.className =
            "custom-infobox-fields";

        const addField = (field = {}) => {

            const row =
                document.createElement("div");

            row.className =
                "custom-infobox-field";

            const label =
                document.createElement("input");

            label.type = "text";

            label.className =
                "custom-field-label";

            label.placeholder =
                "Intitulé";

            label.setAttribute(
                "aria-label",
                "Intitulé du champ"
            );

            label.value = field.label || "";

            const value =
                document.createElement("textarea");

            value.className =
                "custom-field-value";

            value.rows = 2;

            value.placeholder =
                "Valeur du champ";

            value.setAttribute(
                "aria-label",
                "Valeur du champ"
            );

            value.value =
                Array.isArray(field.value)

                    ? field.value.join("\n")

                    : field.value ?? "";

            const actions =
                document.createElement("div");

            actions.className =
                "custom-field-actions";

            actions.append(

                button("↑", () => move(row, -1)),

                button("↓", () => move(row, 1)),

                button("×", () => {

                    if (
                        (label.value.trim() ||
                         value.value.trim()) &&

                        !window.confirm(
                            "Supprimer ce champ ?"
                        )
                    ) return;

                    row.remove();

                    this.changed();

                }, "custom-danger")

            );

const mediaActions = document.createElement("div");

mediaActions.className = "custom-field-media-actions";

mediaActions.append(

    button("🖼 Illustration", () => {

        WikiMediaPicker.open((reference, media) => {

            if (!row.isConnected) return;

            const id = reference.slice(6);

            const caption = window.prompt(
                "Légende de l'illustration :",
                media.title || ""
            );

            if (caption === null) return;

            if (/[\[\]|\r\n]/.test(caption)) {

                alert("La légende contient des caractères invalides.");

                return;
            }

            value.value =
                `[[Media:${id}|${caption}|center|full]]`;

            this.changed();

        });

    })

);

mediaActions.append(

    button("▦ Galerie", () => {

        const initial =
            WikiGalleryEditor.parse(value.value) || [];

        WikiGalleryEditor.open((syntax) => {

            if (!row.isConnected) return;

            value.value = syntax;

            this.changed();

        }, initial);

    })

);

            row.append(

    label,

    value,

    mediaActions,

    actions

);

            fields.append(row);

        };

        card.append(

            header,

            fields,

            button("+ Ajouter un champ", () => {

                addField();

                this.changed();

            })

        );

        if (Array.isArray(section.fields)) {

            section.fields.forEach(addField);

        }

        list.append(card);

    };

    const notice =
        document.createElement("p");

    notice.className = "muted";

    notice.textContent =
        "Mode personnalisé — les modifications " +
        "s'appliquent uniquement à cet article.";

    container.append(

        notice,

        list,

        button("+ Ajouter une rubrique", () => {

            addSection({

                label: "",

                fields: [
                    {
                        label: "",
                        value: ""
                    }
                ]

            });

            this.changed();

        })

    );

    if (Array.isArray(sections)) {

        sections.forEach(addSection);

    }

},
    addOffice() {

        this.readOffices();

        this.offices.push({

            title: "",
            period: "",
            predecessor: "",
            successor: ""

        });

        this.renderOffices();

        this.changed();

    },

/* ==========================================
   TABVLA DIGNITATVM
   Personnalisation des fonctions
   ========================================== */

renderOfficeExtraFields(card, office) {

    const section = document.createElement("section");

    section.className = "office-extra-section";

    const heading = document.createElement("h4");

    heading.textContent = "Champs personnalisés";

    const list = document.createElement("div");

    list.className = "office-extra-fields";

    const createButton = (text, action, label = text) => {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "editor-button";
        button.textContent = text;
        button.title = label;

        button.setAttribute("aria-label", label);

        button.onclick = action;

        return button;

    };

    const addField = (field = {}) => {

        const row = document.createElement("div");

        row.className = "office-extra-field";

        const label = document.createElement("input");

        label.type = "text";
        label.className = "office-extra-label";
        label.placeholder = "Intitulé";
        label.value = field.label || "";

        label.setAttribute(
            "aria-label",
            "Intitulé du champ personnalisé"
        );

        const value = document.createElement("input");

        value.type = "text";
        value.className = "office-extra-value";
        value.placeholder = "Valeur";
        value.value = field.value || "";

        value.setAttribute(
            "aria-label",
            "Valeur du champ personnalisé"
        );

        label.addEventListener("input", () => {
            this.changed();
        });

        value.addEventListener("input", () => {
            this.changed();
        });

        const actions = document.createElement("div");

        actions.className = "office-extra-actions";

        actions.append(

            createButton("↑", () => {

                const previous =
                    row.previousElementSibling;

                if (!previous) return;

                list.insertBefore(row, previous);

                this.changed();

            }, "Monter le champ"),

            createButton("↓", () => {

                const next =
                    row.nextElementSibling;

                if (!next) return;

                list.insertBefore(next, row);

                this.changed();

            }, "Descendre le champ"),

            createButton("×", () => {

                if (
                    (label.value.trim() ||
                     value.value.trim()) &&

                    !window.confirm(
                        "Supprimer ce champ ?"
                    )

                ) return;

                row.remove();

                this.changed();

            }, "Supprimer le champ")

        );

        row.append(label, value, actions);

        list.append(row);

    };

    if (Array.isArray(office.extraFields)) {

        office.extraFields.forEach(addField);

    }

    section.append(

        heading,

        list,

        createButton("+ Ajouter un champ", () => {

            addField();

            this.changed();

        })

    );

    card.append(section);

},

    readOffices() {

    this.offices = Array.from(

        this.field("infobox-offices")
            .querySelectorAll(".infobox-office-card")

    ).map(card => {

        const office = {};

        card.querySelectorAll("[data-office-field]")
            .forEach(input => {

                office[input.dataset.officeField] =
                    input.value;

            });

        office.extraFields = Array.from(

            card.querySelectorAll(".office-extra-field")

        ).map(row => ({

            label: row.querySelector(
                ".office-extra-label"
            ).value,

            value: row.querySelector(
                ".office-extra-value"
            ).value

        }));

        return office;

    });

},

    renderOffices() {

        const container =
            this.field("infobox-offices");

        container.replaceChildren();

        this.offices.forEach((office, index) => {

            const card =
                document.createElement("div");

            card.className = "infobox-office-card";

            const header =
                document.createElement("div");

            header.className =
                "infobox-office-header";

            const title =
                document.createElement("strong");

            title.textContent =
                "Fonction " + (index + 1);

            const actions =
                document.createElement("div");

            actions.className =
                "infobox-office-actions";

            const controls = [

                {
                    text: "↑",
                    label: "Monter",
                    disabled: index === 0,
                    action: () =>
                        this.moveOffice(index, -1)
                },

                {
                    text: "↓",
                    label: "Descendre",
                    disabled:
                        index === this.offices.length - 1,
                    action: () =>
                        this.moveOffice(index, 1)
                },

                {
                    text: "×",
                    label: "Supprimer",
                    className: "remove-office",
                    action: () =>
                        this.removeOffice(index)
                }

            ];

            controls.forEach(control => {

                const button =
                    document.createElement("button");

                button.type = "button";

                button.textContent = control.text;

                button.title = control.label;

                button.setAttribute(
                    "aria-label",
                    control.label
                );

                button.disabled =
                    Boolean(control.disabled);

                if (control.className) {

                    button.className =
                        control.className;

                }

                button.addEventListener(

                    "click",

                    control.action

                );

                actions.append(button);

            });

            header.append(title, actions);

            card.append(header);

            const fields = {

                title: "Intitulé de la fonction",

                period: "Période / Règne",

                predecessor: "Prédécesseur",

                successor: "Successeur"

            };

            Object.entries(fields)
                .forEach(([key, label]) => {

                    const id =
                        "office-" + index + "-" + key;

                    const fieldLabel =
                        document.createElement("label");

                    fieldLabel.htmlFor = id;

                    fieldLabel.textContent = label;

                    const input =
                        document.createElement("input");

                    input.type = "text";

                    input.id = id;

                    input.dataset.officeField = key;

                    input.value = office[key] || "";

                    card.append(fieldLabel, input);

                });

            this.renderOfficeExtraFields(card, office);

            container.append(card);

        });

    },

    moveOffice(index, direction) {

        this.readOffices();

        const target = index + direction;

        if (
            target < 0 ||
            target >= this.offices.length
        ) return;

        [

            this.offices[index],
            this.offices[target]

        ] = [

            this.offices[target],
            this.offices[index]

        ];

        this.renderOffices();

        this.changed();

    },

    removeOffice(index) {

        this.readOffices();

        const office = this.offices[index];

        if (
           Object.values(office).some(value => {

    if (Array.isArray(value)) {

        return value.some(field =>
            field.label?.trim() ||
            field.value?.trim()
        );

    }

    return typeof value === "string" &&
        value.trim() !== "";

}) &&
            !window.confirm(
                "Supprimer cette fonction ?"
            )
        ) return;

        this.offices.splice(index, 1);

        this.renderOffices();

        this.changed();

    },

    changed() {

        WikiEditor.dirty = true;

        this.schedulePreview();

    },

    /* ======================================
       COLLECTE DES DONNEES
       ====================================== */

    collectFields() {

        const fields = {};

        this.field("infobox-dynamic-fields")
            .querySelectorAll("[data-infobox-field]")
            .forEach(input => {

                const value = input.value.trim();

                if (value) {

                    fields[input.dataset.infoboxField] =
                        value;

                }

            });

        this.readOffices();

        const offices = this.offices

    .map(office => ({

        title: (office.title || "").trim(),

        period: (office.period || "").trim(),

        predecessor:
            (office.predecessor || "").trim(),

        successor:
            (office.successor || "").trim(),

        extraFields: (office.extraFields || [])

            .map(field => ({

                label: (field.label || "").trim(),

                value: (field.value || "").trim()

            }))

            .filter(field =>
                field.label || field.value
            )

    }))

    .filter(office =>

        office.title ||
        office.period ||
        office.predecessor ||
        office.successor ||
        office.extraFields.length > 0

    );

         return {
            title:
                this.field("infobox-title")
                    .value.trim(),

            subtitle:
                this.field("infobox-subtitle")
                    .value.trim(),

            image:
                 this.field("infobox-image")
                     .value.trim() || null,

            caption:
                this.field("infobox-caption")
                    .value.trim(),

            offices: offices,

fields: fields,

...(this.mode === "custom"

    ? {

        mode: "custom",

        sections: this.readCustomSections()

    }

    : {}

)

        };

    },

    collect() {

        if (!this.ready || this.loading) {

            throw new Error(
                "Le formulaire d'infobox " +
                "est encore en cours de chargement."
            );

        }

        if (!this.enabled) return {};

        if (!this.template) {

            throw new Error(
                "Le modèle d'infobox est indisponible."
            );

        }

        const data = this.collectFields();
        for (const office of data.offices) {

    for (const field of office.extraFields || []) {

        if (field.value && !field.label) {

            throw new Error(
                "Chaque champ personnalisé d'une " +
                "fonction doit posséder un intitulé."
            );

        }

    }

    office.extraFields =
        (office.extraFields || []).filter(field =>
            field.label && field.value
        );

    if (!office.extraFields.length) {

        delete office.extraFields;

    }

}
        if (data.mode === "custom") {

    for (const section of data.sections) {

        const filledFields =
            section.fields.filter(field =>

                WikiInfobox.hasValue(field.value)

            );

        if (filledFields.length && !section.label) {

            throw new Error(
                "Chaque rubrique contenant " +
                "des informations doit avoir un nom."
            );
        }

        if (filledFields.some(
            field => !field.label
        )) {

            throw new Error(
                "Chaque champ renseigné doit " +
                "posséder un intitulé."
            );
        }

    }

}

        if (!data.title) {

            data.title =
                this.field("article-title")
                    .value.trim();

        }

        if (
            data.offices.some(
                office => !office.title
            )
        ) {

            throw new Error(
                "Chaque fonction doit posséder " +
                "un intitulé."
            );

        }

        return data;

    },

    /* ======================================
       RESTAURATION DU FORMULAIRE
       ====================================== */

    populate(data) {

         if (data.mode === "custom" || this.type === "libre") {

    this.renderCustomFields(
        data.sections || []
    );

} else if (this.mode === "custom" && this.template) {

    this.renderFields();

}

        this.field("infobox-title").value =
            data.title || "";

        this.field("infobox-subtitle").value =
            data.subtitle || "";

        this.field("infobox-caption").value =
            data.caption || "";

        this.field("infobox-image").value =
            data.image || "";

        WikiMediaPicker.refreshInfobox();

        this.field("infobox-dynamic-fields")
            .querySelectorAll("[data-infobox-field]")
            .forEach(input => {

                const value =
                    data.fields?.[
                        input.dataset.infoboxField
                    ];

                input.value = Array.isArray(value)

                    ? value.join("\n")

                    : value ?? "";

            });

        this.offices = Array.isArray(data.offices)

            ? data.offices.map(office => ({
                ...office
            }))

            : [];

        this.renderOffices();

    },

    /* ======================================
       PREVISUALISATION
       ====================================== */

    schedulePreview() {

        clearTimeout(this.previewTimer);

        this.previewTimer = setTimeout(() => {

            this.updatePreview();

        }, 200);

    },

    async updatePreview() {

        if (this.previewRunning) {

            this.previewPending = true;

            return;

        }

        this.previewRunning = true;

        const preview =
            this.field("article-infobox");

        try {

            if (!this.enabled || !this.template) {

                preview.hidden = true;

                preview.replaceChildren();

                return;

            }

            const data = this.collectFields();

            if (!data.title) {

                data.title =
                    this.field("article-title")
                        .value.trim() ||
                    "Titre de l'article";

            }

            const article = {

                id: "__preview__",

                title: data.title,

                type: this.type,

                infobox: data

            };

            preview.replaceChildren();

            await WikiInfobox.render(

                article,

                this.articles

            );

            preview.querySelectorAll("a")
                .forEach(link => {

                    link.removeAttribute("href");

                });

            this.field("infobox-error").hidden = true;

        } catch (error) {

            console.error(error);

            this.showError(
                "Impossible de générer l'aperçu."
            );

        } finally {

            this.previewRunning = false;

            if (this.previewPending) {

                this.previewPending = false;

                this.schedulePreview();

            }

        }

    },

    showError(message) {

        const container =
            this.field("infobox-error");

        container.textContent = message;

        container.hidden = false;

    }

};

document.addEventListener("DOMContentLoaded", () => {

    WikiInfoboxEditor.init().catch(error => {

        console.error(
            "Erreur Tabulæ Encyclopædicæ :",
            error
        );

    });

});

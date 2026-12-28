
/* ==========================================
   INTEGRATIO PORTAE
   Qvaestio Coronae Maledictae
   v0.3.0
   ========================================== */

const WikiAccount = {

    container: null,

    async init() {

        this.container = document.getElementById(
            "wiki-account"
        );

        if (!this.container) return;

        try {

            const profile = await WikiAuth.getProfile();

            if (profile) {

                this.renderConnected(profile);

            } else {

                this.renderGuest();

            }

        } catch (error) {

            console.error(
                "Erreur du menu utilisateur :",
                error
            );

            this.renderGuest();

        }
    },

    renderGuest() {

        this.container.replaceChildren();

        const link = document.createElement("a");

        link.href = "login.html";
        link.className = "account-button";
        link.textContent = "Connexion";
        link.title = "Porta Scriptorii";

        this.container.append(link);

    },

    renderConnected(profile) {

        this.container.replaceChildren();

        const identity = document.createElement("div");

        identity.className = "account-identity";

        const name = document.createElement("span");

        name.className = "account-name";
        name.textContent = "Salve, " + profile.display_name;

        const role = document.createElement("span");

        role.className = "account-role";

        if (profile.role === "admin") {

            role.textContent = "Primus Administrator";
            role.classList.add("account-admin");

        } else {

            role.textContent = "Lector Archivorum";

        }

        identity.append(name, role);

        this.container.append(identity);

        const actions = document.createElement("div");

        actions.className = "account-actions";

        if (profile.role === "admin") {

            const scriptorium = document.createElement("button");

            scriptorium.type = "button";
            scriptorium.className =
                "account-button scriptorium-button";

            scriptorium.textContent = "Scriptorium";
            scriptorium.title = "Administration du wiki";

            scriptorium.addEventListener("click", () => {
                window.location.href = "scriptorium.html";
           });

            actions.append(scriptorium);

        }

        const logout = document.createElement("button");

        logout.type = "button";
        logout.className = "account-button logout-button";
        logout.textContent = "Déconnexion";

        logout.addEventListener("click", async () => {

            logout.disabled = true;

            try {

                await WikiAuth.logout();

                window.location.replace("index.html");

            } catch (error) {

                console.error(error);

                alert("Impossible de se déconnecter.");

                logout.disabled = false;

            }

        });

        actions.append(logout);

        this.container.append(actions);

    }

};

document.addEventListener("DOMContentLoaded", () => {

    WikiAccount.init();

    // Actualise la page si la session disparaît,
    // notamment lors d'une déconnexion dans un autre onglet.
    WikiDB.auth.onAuthStateChange((event) => {

        if (event === "SIGNED_OUT") {

            window.location.replace("index.html");

        }

    });

});

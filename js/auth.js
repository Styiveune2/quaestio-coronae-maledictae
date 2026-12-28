
const WikiAuth = {

    async login(email, password) {

        const { data, error } =
            await WikiDB.auth.signInWithPassword({
                email,
                password
            });

        if (error) throw error;

        return data.user;
    },

    async logout() {

        const { error } =
            await WikiDB.auth.signOut();

        if (error) throw error;
    },

    async getUser() {

        const { data, error } =
            await WikiDB.auth.getUser();

        if (error) return null;

        return data.user;
    },

    async getProfile() {

        const user = await this.getUser();

        if (!user) return null;

        const { data, error } = await WikiDB
            .from("profiles")
            .select("id, display_name, role")
            .eq("id", user.id)
            .single();

        if (error) {
            console.error("Erreur de profil :", error);
            return null;
        }

        return data;
    },

    async isAdmin() {

        const profile = await this.getProfile();

        return profile?.role === "admin";
    }
};

firebase.initializeApp(window.BAKER_OLD_FIREBASE_CONFIG);

const migrationAuth = firebase.auth();
const migrationDatabase = firebase.firestore();
const migrationForm = document.querySelector("#migration-form");
const migrationStatus = document.querySelector("#migration-status");

migrationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(migrationForm);
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const overwrite = formData.has("overwrite");
  const submitButton = migrationForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  migrationStatus.textContent = "Memeriksa akun dan membaca data lokal...";

  try {
    const credential = await migrationAuth.signInWithEmailAndPassword(email, password);
    const staffSnapshot = await migrationDatabase.collection("staff").doc(credential.user.uid).get();
    if (!staffSnapshot.exists || staffSnapshot.data().role !== "owner" || staffSnapshot.data().active !== true) {
      throw new Error("Akun ini tidak memiliki akses owner.");
    }

    const response = await fetch("api/state.php", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`API MySQL lokal merespons ${response.status}.`);
    const result = await response.json();
    if (!result.state || !Array.isArray(result.state.products) || !Array.isArray(result.state.orders)) {
      throw new Error("State MySQL lokal kosong atau formatnya tidak valid.");
    }

    const state = { ...result.state, customAccounts: [] };
    const stateRef = migrationDatabase.collection("appState").doc("current");
    const existing = await stateRef.get();
    if (existing.exists && !overwrite) throw new Error("State Firestore sudah ada. Centang pilihan overwrite jika memang ingin menggantinya.");
    await stateRef.set(state);
    migrationStatus.textContent = `Migrasi berhasil: ${state.products.length} produk dan ${state.orders.length} transaksi/order.`;
  } catch (error) {
    console.error("MySQL to Firestore migration failed:", error);
    migrationStatus.textContent = error.message || "Migrasi gagal.";
  } finally {
    await migrationAuth.signOut();
    submitButton.disabled = false;
  }
});

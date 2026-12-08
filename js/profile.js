
// Show different sections of the website
function showSection(section) {

    document.querySelector(".tq-preview-main").style.display = "none";

    document.getElementById("login").style.display = "none";
    document.getElementById("signup").style.display = "none";
    document.getElementById("profile").style.display = "none";
    document.getElementById("games").style.display = "none";

    if (section === "home") {
        document.querySelector(".tq-preview-main").style.display = "block";
    } else {
        document.getElementById(section).style.display = "flex";
    }

    if (section === "profile") {
        loadProfile();
    }
}


// Create an account
document.getElementById("signupForm").addEventListener("submit", function(event) {

    event.preventDefault();

    const name = document.getElementById("signupName").value;
    const email = document.getElementById("signupEmail").value;
    const password = document.getElementById("signupPassword").value;

    const account = {
        name: name,
        email: email,
        password: password,
        avatar: "knight",
        theme: "system"
    };

    localStorage.setItem("taskquestAccount", JSON.stringify(account));

    alert("Account created successfully!");

    showSection("profile");

});


// Log in to an account
document.getElementById("loginForm").addEventListener("submit", function(event) {

    event.preventDefault();

    const email = document.getElementById("loginEmail").value;
    const password = document.getElementById("loginPassword").value;

    const account = JSON.parse(localStorage.getItem("taskquestAccount"));

    if (account && account.email === email && account.password === password) {

        alert("Login successful!");

        showSection("profile");

    } else {

        alert("Incorrect email or password. Please sign up first.");

    }

});


// Load profile information
function loadProfile() {

    const account = JSON.parse(localStorage.getItem("taskquestAccount"));

    if (account) {

        document.getElementById("username").value = account.name;
        document.getElementById("profileEmail").value = account.email;
        document.getElementById("avatar").value = account.avatar;
        document.getElementById("profileTheme").value = account.theme;

        updateAvatar();
        updateTheme();

    }

}


// Update avatar
function updateAvatar() {

    const avatar = document.getElementById("avatar").value;

    const avatars = {
        knight: "⚔️",
        wizard: "🧙",
        dragon: "🐉",
        star: "⭐"
    };

    document.getElementById("avatarPreview").textContent = avatars[avatar];

}


// Change avatar when selected
document.getElementById("avatar").addEventListener("change", updateAvatar);


// Update website theme
function updateTheme() {

    const theme = document.getElementById("profileTheme").value;

    if (theme === "dark") {

        document.documentElement.setAttribute("data-theme", "dark");

    } else if (theme === "light") {

        document.documentElement.setAttribute("data-theme", "light");

    } else {

        document.documentElement.removeAttribute("data-theme");

    }

}


// Change theme when selected
document.getElementById("profileTheme").addEventListener("change", updateTheme);


// Save profile information
function saveProfile() {

    const account = JSON.parse(localStorage.getItem("taskquestAccount"));

    if (!account) {

        alert("Please create an account first.");

        showSection("signup");

        return;

    }

    account.name = document.getElementById("username").value;
    account.email = document.getElementById("profileEmail").value;
    account.avatar = document.getElementById("avatar").value;
    account.theme = document.getElementById("profileTheme").value;

    localStorage.setItem("taskquestAccount", JSON.stringify(account));

    updateAvatar();
    updateTheme();

    alert("Your profile has been saved!");

}


// Show home page when website opens
showSection("home");

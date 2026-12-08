
const form = document.getElementById("signup-form");
const avatarOptions = document.querySelectorAll('input[name="avatar"]');
const previewAvatar = document.getElementById("preview-avatar");
const previewName = document.getElementById("preview-name");
const nameInput = document.getElementById("name");
const themeSelect = document.getElementById("theme");

// Update character preview
function updateAvatar() {

    let selectedAvatar = document.querySelector('input[name="avatar"]:checked').value;

    let avatars = {
        knight: "🛡️",
        dragon: "🐉",
        wizard: "🧙"
    };

    previewAvatar.textContent = avatars[selectedAvatar];
}

// Update preview name
nameInput.addEventListener("input", function() {

    if (nameInput.value.trim() === "") {
        previewName.textContent = "Your Character";
    } else {
        previewName.textContent = nameInput.value;
    }

});

// Change avatar when selected
avatarOptions.forEach(function(option) {
    option.addEventListener("change", updateAvatar);
});

// Update theme preview
function updateTheme() {

    let selectedTheme = themeSelect.value;

    form.classList.remove("signup-dark", "signup-light");

    if (selectedTheme === "dark") {
        form.classList.add("signup-dark");
    }

    if (selectedTheme === "light") {
        form.classList.add("signup-light");
    }

    if (selectedTheme === "system") {

        if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
            form.classList.add("signup-dark");
        } else {
            form.classList.add("signup-light");
        }

    }

}

themeSelect.addEventListener("change", updateTheme);

// Initial preview
updateAvatar();
updateTheme();

// Save profile
form.addEventListener("submit", function(event) {

    event.preventDefault();

    let selectedAvatar = document.querySelector('input[name="avatar"]:checked').value;

    let profile = {
        username: nameInput.value,
        email: document.getElementById("email").value,
        avatar: selectedAvatar,
        theme: themeSelect.value
    };

    localStorage.setItem("taskquestProfile", JSON.stringify(profile));
    localStorage.setItem("theme", themeSelect.value);

    alert("Account created!");

   
});

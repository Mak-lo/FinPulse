//get the registration form
const registrationForm = document.getElementById('registerForm');

//listen for form submission
registrationForm.addEventListener('submit',async (event)=>{
    //prevent page from refreshing and removing written values
    event.preventDefault();

    //get the values entered by the user
    const name = document.getElementById('name').value;
    const surname = document.getElementById('surname').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    //send the registration information
    const response = await fetch('https://finpulse-fxe5.onrender.com/api/auth/register',{
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            name,
            surname,
            email,
            password
        })
    });

     // Get the response from the backend
    const data = await response.json();

    if (response.ok) {
        alert('Account created successfully!');

        window.location.href = 'index.html';
    } else {
        alert(data.message);
    }
});



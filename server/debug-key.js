require('dotenv').config();
console.log("--- FASTSPRING_PRIVATE_KEY DEBUG ---");
const key = process.env.FASTSPRING_PRIVATE_KEY;
if (!key) {
    console.log("KEY NOT FOUND");
} else {
    console.log("Key Length:", key.length);
    console.log("First Line:", key.split('\n')[0]);
    console.log("Last Line:", key.split('\n').pop());
    console.log("Number of lines detected:", key.split('\n').length);
}
console.log("------------------------------------");

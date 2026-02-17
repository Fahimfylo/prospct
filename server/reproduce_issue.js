const axios = require('axios');

async function testInvalidUrl() {
  try {
    console.log("Testing axios.post('')");
    await axios.post('', {});
  } catch (error) {
    console.log("Caught error for empty string:", error.message);
  }

  try {
    console.log("Testing axios.post('invalid')");
    await axios.post('invalid', {});
  } catch (error) {
    console.log("Caught error for 'invalid':", error.message);
  }
}

testInvalidUrl();

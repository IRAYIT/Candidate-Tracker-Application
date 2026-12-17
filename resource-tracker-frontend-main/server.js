const express = require('express');
const helmet = require('helmet');
const app = express();
// CSP is left off for now: set one once you know every script/font/image host you use
app.use(helmet({ contentSecurityPolicy: false }));
const path = require('path');
app.use(express.static(path.join(__dirname, 'build')));
app.get('*', function (req, res) {
    res.sendFile(path.join(__dirname, 'build', 'index.html'))
});
app.listen(3002, () => {
   console.log("server is r  unnig on port 3002");
   console.log("Open your browser and hit url '3.129.217.224:3002'");
});
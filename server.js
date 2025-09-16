const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const port = process.env.PORT || 3000;
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

app.use(express.static(path.join(__dirname, "public")));

let users = []; // {id, username, online, room}

const updateUserLists = () => {
  io.emit("update-user-list", users.filter(u => u.online));
};

io.on("connection", (socket) => {
  console.log("Cliente conectado:", socket.id);

  socket.on("set-username", (username) => {
    let user = users.find(u => u.id === socket.id);

    if (!user) {
      user = { id: socket.id, username, online: true, room: null };
      users.push(user);
    } else {
      user.username = username;
      user.online = true;
    }

    updateUserLists();
  });

  socket.on("join-room", (room) => {
    socket.join(room);
    let user = users.find(u => u.id === socket.id);
    if(user) {
      user.room = room;
      socket.to(room).emit("chat-message", { username: "Sistema", message: `${user.username} se ha unido a la sala` });
      io.to(room).emit("update-room-users", users.filter(u => u.room === room && u.online));
    }
  });

  socket.on("leave-room", (room) => {
    socket.leave(room);
    const user = users.find(u => u.id === socket.id);
    if(user) user.room = null;
    io.to(room).emit("update-room-users", users.filter(u => u.room === room && u.online));
  });

  socket.on("chat-message", ({ room, username, message }) => {
    io.to(room).emit("chat-message", { username, message });
  });

  socket.on("logout", () => {
    const user = users.find(u => u.id === socket.id);
    if(user){
        user.online = false;
        updateUserLists();
        if(user.room){
            io.to(user.room).emit("update-room-users", users.filter(u => u.room === user.room && u.online));
            io.to(user.room).emit("chat-message", { username: "Sistema", message: `${user.username} se ha desconectado` });
        }
        console.log(`Usuario desconectado manualmente: ${user.username}`);
    }
  });

  socket.on("disconnect", () => {
    const user = users.find(u => u.id === socket.id);
    if(user) user.online = false;

    updateUserLists();

    if(user && user.room){
      io.to(user.room).emit("update-room-users", users.filter(u => u.room === user.room && u.online));
      io.to(user.room).emit("chat-message", { username: "Sistema", message: `${user.username} se ha desconectado` });
    }

    console.log(`Cliente desconectado: ${user ? user.username : socket.id}`);
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Servidor corriendo en http://localhost:${port}`);
});

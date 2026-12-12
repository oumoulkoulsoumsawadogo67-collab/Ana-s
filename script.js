
body {
  margin: 0;
  font-family: Arial, sans-serif;
  background: #101525;
  color: white;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
}

.app {
  text-align: center;
  padding: 25px;
  width: 85%;
  max-width: 400px;
  background: #1c263b;
  border-radius: 20px;
}

h1 {
  color: #65b8ff;
}

.avatar {
  position: relative;
  width: 220px;
  height: 220px;
  margin: 20px auto;
  animation: tete 5s ease-in-out infinite;
}

.avatar img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

.bouche {
  position: absolute;
  width: 24px;
  height: 8px;
  background: #6b1825;
  border-radius: 50%;
  left: 50%;
  top: 67%;
  transform: translateX(-50%);
  transition: height 0.1s;
}

input {
  width: 90%;
  padding: 12px;
  margin: 15px 0;
  border-radius: 10px;
  border: none;
}

button {
  padding: 12px 20px;
  margin: 5px;
  background: #168cff;
  color: white;
  border: none;
  border-radius: 10px;
}

@keyframes tete {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  25% { transform: translateY(-3px) rotate(1deg); }
  75% { transform: translateY(2px) rotate(-1deg); }
}

package main

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"

	"github.com/gorilla/mux"
)

type Book struct {
	ID          int    `json:"id"`
	Title       string `json:"title"`
	Author      string `json:"author"`
	Cover       string `json:"cover"`
	Description string `json:"description"`
}

type User struct {
	ID        string `json:"id"`
	Password  string `json:"password"`
	Name      string `json:"name"`
	Avatar    string `json:"avatar"`
	Favorites []int  `json:"favorites"`
	Read      []int  `json:"read"`
}

var (
	users = make(map[string]User)
	books = []Book{
		{ID: 1, Title: "Мастер и Маргарита", Author: "Михаил Булгаков", Cover: "imgs/Мастер.jpg", Description: "Роман о дьяволе, посетившем Москву 1930-х годов."},
		{ID: 2, Title: "Преступление и наказание", Author: "Фёдор Достоевский", Cover: "imgs/Преступление.png", Description: "История студента Родиона Раскольникова."},
		{ID: 3, Title: "Война и мир", Author: "Лев Толстой", Cover: "imgs/Война.jpg", Description: "Эпопея о русском обществе в эпоху войн против Наполеона."},
		{ID: 4, Title: "Евгений Онегин", Author: "Александр Пушкин", Cover: "imgs/Онегин.jpg", Description: "Роман в стихах о молодом дворянине."},
	}
)

func enableCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func registerHandler(w http.ResponseWriter, r *http.Request) {
	var creds struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	body, _ := io.ReadAll(r.Body)
	json.Unmarshal(body, &creds)

	if _, exists := users[creds.Username]; exists {
		http.Error(w, "Пользователь уже существует", http.StatusConflict)
		return
	}

	users[creds.Username] = User{
		ID:        creds.Username,
		Password:  creds.Password,
		Name:      creds.Username,
		Avatar:    "",
		Favorites: []int{},
		Read:      []int{},
	}
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]string{"message": "Регистрация успешна"})
}

func loginHandler(w http.ResponseWriter, r *http.Request) {
	var creds struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	body, _ := io.ReadAll(r.Body)
	json.Unmarshal(body, &creds)

	user, exists := users[creds.Username]
	if !exists || user.Password != creds.Password {
		http.Error(w, "Неверный логин или пароль", http.StatusUnauthorized)
		return
	}

	token := "fake-token-" + creds.Username
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"token": token,
		"user":  user,
		"books": books,
	})
}

func getUserHandler(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	userID := vars["userId"]

	user, exists := users[userID]
	if !exists {
		http.Error(w, "Пользователь не найден", http.StatusNotFound)
		return
	}
	json.NewEncoder(w).Encode(user)
}

func updateUserHandler(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	userID := vars["userId"]

	var updatedUser User
	body, _ := io.ReadAll(r.Body)
	json.Unmarshal(body, &updatedUser)

	user, exists := users[userID]
	if !exists {
		http.Error(w, "Пользователь не найден", http.StatusNotFound)
		return
	}

	user.Name = updatedUser.Name
	user.Favorites = updatedUser.Favorites
	user.Read = updatedUser.Read
	users[userID] = user

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
}

func saveAvatarHandler(w http.ResponseWriter, r *http.Request) {
	vars := mux.Vars(r)
	userID := vars["userId"]

	r.ParseMultipartForm(10 << 20)
	file, handler, err := r.FormFile("avatar")
	if err != nil {
		http.Error(w, "Ошибка загрузки", http.StatusBadRequest)
		return
	}
	defer file.Close()

	avatarDir := filepath.Join("public", "avatars")
	os.MkdirAll(avatarDir, 0755)

	filename := fmt.Sprintf("%s%s", userID, filepath.Ext(handler.Filename))
	filepath := filepath.Join(avatarDir, filename)

	dst, _ := os.Create(filepath)
	defer dst.Close()
	io.Copy(dst, file)

	avatarURL := "avatars/" + filename

	user := users[userID]
	user.Avatar = avatarURL
	users[userID] = user

	json.NewEncoder(w).Encode(map[string]string{"avatar": avatarURL})
}

func main() {
	r := mux.NewRouter()
	r.HandleFunc("/api/register", registerHandler).Methods("POST")
	r.HandleFunc("/api/login", loginHandler).Methods("POST")
	r.HandleFunc("/api/user/{userId}", getUserHandler).Methods("GET")
	r.HandleFunc("/api/user/{userId}", updateUserHandler).Methods("POST")
	r.HandleFunc("/api/user/{userId}/avatar", saveAvatarHandler).Methods("POST")

	r.PathPrefix("/").Handler(http.FileServer(http.Dir("./public/")))

	handler := enableCORS(r)

	fmt.Println("Сервер запущен на http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", handler))
}

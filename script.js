import { initializeApp } from "https://www.gstatic.com/firebasejs/12.12.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.12.1/firebase-analytics.js";
import { getDatabase, ref, push, set, onValue, remove, update } from "https://www.gstatic.com/firebasejs/12.12.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyB3YusOk_S_YcXYYmy64QsfUQr6rSHmoGY",
  authDomain: "hanbin-todo-backend-7126c.firebaseapp.com",
  projectId: "hanbin-todo-backend-7126c",
  storageBucket: "hanbin-todo-backend-7126c.firebasestorage.app",
  messagingSenderId: "676781753929",
  appId: "1:676781753929:web:7572d391e331141c0ba198",
  measurementId: "G-1GCL39LLFG",
  databaseURL: "https://hanbin-todo-backend-7126c-default-rtdb.firebaseio.com/",
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const database = getDatabase(app);
const tasksRef = ref(database, "tasks");

document.addEventListener("DOMContentLoaded", () => {
  const todoForm = document.getElementById("todo-form");
  const todoInput = document.getElementById("todo-input");
  const todoList = document.getElementById("todo-list");
  const emptyState = document.getElementById("empty-state");
  const taskCount = document.getElementById("task-count");

  // 상태 관리 (로컬 캐시를 먼저 사용하여 깜빡임 방지)
  let tasks = JSON.parse(localStorage.getItem("tasksCache")) || [];
  
  // 캐시된 데이터로 즉시 화면을 그려줍니다.
  renderTasks();

  // 파이어베이스에서 실시간으로 데이터 가져오기
  onValue(tasksRef, (snapshot) => {
    const data = snapshot.val();
    tasks = [];
    if (data) {
      for (let id in data) {
        tasks.push({ id, ...data[id] });
      }
      tasks.sort((a, b) => a.createdAt - b.createdAt);
    }
    // 받아온 최신 데이터를 로컬 캐시에 저장합니다.
    localStorage.setItem("tasksCache", JSON.stringify(tasks));
    // 최신 데이터로 화면을 다시 그립니다.
    renderTasks();
  });

  // 폼 제출 이벤트 (할 일 추가)
  todoForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const taskText = todoInput.value.trim();

    if (taskText !== "") {
      addTask(taskText);
      todoInput.value = "";
      todoInput.focus();
    }
  });

  // 할 일 추가 함수
  async function addTask(text) {
    const newTaskRef = push(tasksRef);
    await set(newTaskRef, {
      text: text,
      completed: false,
      createdAt: Date.now(),
    });
  }

  // 할 일 삭제 함수
  async function deleteTask(id) {
    const taskRef = ref(database, `tasks/${id}`);
    await remove(taskRef);
  }

  // 할 일 완료 상태 토글 함수
  async function toggleTask(id) {
    const task = tasks.find((t) => t.id === id);
    if (task) {
      const taskRef = ref(database, `tasks/${id}`);
      await update(taskRef, { completed: !task.completed });
    }
  }

  // 할 일 수정 모드 진입
  function editTask(id) {
    const itemElement = document.querySelector(`[data-id="${id}"]`);
    itemElement.classList.add("editing");

    const editInput = itemElement.querySelector(".edit-input");
    editInput.focus();
    // 커서를 맨 끝으로 이동
    const val = editInput.value;
    editInput.value = "";
    editInput.value = val;
  }

  // 할 일 수정 저장
  async function saveEdit(id, newText) {
    if (newText.trim() === "") {
      deleteTask(id);
      return;
    }

    const taskRef = ref(database, `tasks/${id}`);
    await update(taskRef, { text: newText.trim() });
  }

  // 화면에 할 일 목록 그리기
  function renderTasks() {
    // 목록 비우기
    todoList.innerHTML = "";

    // 카운트 업데이트
    const activeTasks = tasks.filter((task) => !task.completed).length;
    taskCount.textContent = activeTasks;

    // 빈 상태 표시 여부
    if (tasks.length === 0) {
      emptyState.classList.remove("hidden");
      todoList.style.display = "none";
    } else {
      emptyState.classList.add("hidden");
      todoList.style.display = "flex";

      // 각 태스크를 DOM에 추가
      tasks.forEach((task) => {
        const li = document.createElement("li");
        li.className = `todo-item ${task.completed ? "completed" : ""}`;
        li.setAttribute("data-id", task.id);

        li.innerHTML = `
                    <label class="checkbox-wrapper">
                        <input type="checkbox" ${task.completed ? "checked" : ""}>
                    </label>
                    <span class="task-content">${escapeHTML(task.text)}</span>
                    <input type="text" class="edit-input" value="${escapeHTML(task.text)}">
                    <div class="actions">
                        <button class="btn-action btn-edit" title="수정"><i class="fas fa-pen"></i></button>
                        <button class="btn-action btn-save" title="저장"><i class="fas fa-check"></i></button>
                        <button class="btn-action btn-delete" title="삭제"><i class="fas fa-trash"></i></button>
                    </div>
                `;

        // 이벤트 리스너 등록

        // 1. 체크박스 토글
        const checkbox = li.querySelector('input[type="checkbox"]');
        checkbox.addEventListener("change", () => toggleTask(task.id));

        // 2. 삭제 버튼
        const deleteBtn = li.querySelector(".btn-delete");
        deleteBtn.addEventListener("click", () => deleteTask(task.id));

        // 3. 수정 버튼
        const editBtn = li.querySelector(".btn-edit");
        editBtn.addEventListener("click", () => editTask(task.id));

        // 4. 저장 버튼
        const saveBtn = li.querySelector(".btn-save");
        const editInput = li.querySelector(".edit-input");

        saveBtn.addEventListener("click", () =>
          saveEdit(task.id, editInput.value),
        );

        // 5. 인풋 엔터키 처리
        editInput.addEventListener("keypress", (e) => {
          if (e.key === "Enter") {
            saveEdit(task.id, editInput.value);
          }
        });

        // 6. 포커스 잃었을 때 취소 또는 저장 처리 (선택사항)
        editInput.addEventListener("keyup", (e) => {
          if (e.key === "Escape") {
            renderTasks(); // 변경 취소하고 리렌더링
          }
        });

        todoList.appendChild(li);
      });
    }
  }

  // XSS 방지를 위한 HTML 이스케이프 함수
  function escapeHTML(str) {
    return str.replace(
      /[&<>'"]/g,
      (tag) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          "'": "&#39;",
          '"': "&quot;",
        })[tag],
    );
  }
});

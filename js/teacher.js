
import { auth, db, firebaseConfigured } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  query,
  where,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";

// DOM helper
const $ = (id) => document.getElementById(id);

// Current logged-in user
let currentUser = null;
let authReady = false;

// Display messages
function msg(text, bad = false) {
  const element = $("portalMessage");

  if (!element) {
    console[bad ? "error" : "log"](text);
    return;
  }

  element.textContent = text;
  element.classList.remove("hidden", "error");

  if (bad) {
    element.classList.add("error");
  }
}

// Escape HTML to prevent HTML injection
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[char];
  });
}

// Render table
function render(items, columns) {
  if (!items.length) {
    return '<div class="empty-state">No records available yet.</div>';
  }

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            ${columns
              .map((column) => `<th>${safe(column[1])}</th>`)
              .join("")}
          </tr>
        </thead>

        <tbody>
          ${items
            .map(
              (item) => `
                <tr>
                  ${columns
                    .map(
                      (column) => `
                        <td>${safe(column[2](item))}</td>
                      `
                    )
                    .join("")}
                </tr>
              `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

// Load Firestore records
async function list(
  collectionName,
  targetId,
  columns,
  constraints = []
) {
  const element = $(targetId);

  if (!element) return [];

  try {
    element.textContent = "Loading records...";

    const recordsQuery = query(
      collection(db, collectionName),
      ...constraints,
      limit(100)
    );

    const snapshot = await getDocs(recordsQuery);

    const records = snapshot.docs.map((document) => ({
      id: document.id,
      ...document.data()
    }));

    element.innerHTML = render(records, columns);

    return records;
  } catch (error) {
    console.error(
      `Error loading ${collectionName}:`,
      error.code,
      error.message
    );

    element.textContent =
      "Could not load records. Check Firestore rules, teacher permissions, and collection names.";

    return null;
  }
}

// Update dashboard metrics
async function updateMetric(
  collectionName,
  metricId,
  teacherUid
) {
  const element = $(metricId);

  if (!element) return;

  try {
    const recordsQuery = query(
      collection(db, collectionName),
      where("teacherUid", "==", teacherUid),
      limit(1000)
    );

    const snapshot = await getDocs(recordsQuery);

    element.textContent = snapshot.size;
  } catch (error) {
    console.error(
      `Metric error (${collectionName}):`,
      error.code,
      error.message
    );

    element.textContent = "—";
  }
}

// Get a required form value
function valueOf(id) {
  const element = $(id);

  if (!element) {
    throw new Error(`Required HTML element not found: #${id}`);
  }

  return element.value.trim();
}

// Validate authenticated teacher
function requireTeacher() {
  if (!authReady || !currentUser) {
    msg("Please wait for authentication or log in again.", true);
    return false;
  }

  return true;
}

// Homework table
const homeworkColumns = [
  ["title", "Title", (item) => item.title],
  ["subject", "Subject", (item) => item.subject],
  ["className", "Class", (item) => item.className],
  ["dueDate", "Due date", (item) => item.dueDate]
];

// Attendance table
const attendanceColumns = [
  ["date", "Date", (item) => item.date],
  ["studentUid", "Student UID", (item) => item.studentUid],
  ["status", "Status", (item) => item.status],
  ["className", "Class", (item) => item.className]
];

// Results table
const resultsColumns = [
  ["examName", "Exam", (item) => item.examName],
  ["studentUid", "Student UID", (item) => item.studentUid],
  ["subject", "Subject", (item) => item.subject],
  [
    "marksObtained",
    "Marks",
    (item) =>
      `${item.marksObtained ?? 0} / ${item.maxMarks ?? "—"}`
  ]
];

// Load teacher dashboard
async function loadDashboard(teacherUid) {
  await Promise.all([
    list(
      "homework",
      "homeworkList",
      homeworkColumns,
      [where("teacherUid", "==", teacherUid)]
    ),

    list(
      "attendance",
      "attendanceList",
      attendanceColumns,
      [where("teacherUid", "==", teacherUid)]
    ),

    list(
      "results",
      "resultsList",
      resultsColumns,
      [where("teacherUid", "==", teacherUid)]
    ),

    updateMetric("homework", "homeworkMetric", teacherUid),

    updateMetric("attendance", "attendanceMetric", teacherUid),

    updateMetric("results", "resultsMetric", teacherUid)
  ]);
}

// Authentication and teacher profile
onAuthStateChanged(auth, async (user) => {
  authReady = true;

  if (!user) {
    currentUser = null;
    location.href = "../auth/login.html";
    return;
  }

  if (!firebaseConfigured) {
    msg(
      "Firebase configuration is missing. Check js/firebase.js.",
      true
    );
    return;
  }

  currentUser = user;

  try {
    const profileRef = doc(db, "users", user.uid);
    const profileSnapshot = await getDoc(profileRef);

    if (!profileSnapshot.exists()) {
      msg(
        "Teacher profile not found. Ask your school administrator to create your profile.",
        true
      );
      return;
    }

    const profile = profileSnapshot.data();

    if (profile.role !== "teacher") {
      msg("Access denied. This portal is for teachers only.", true);

      await signOut(auth);

      location.href = "../auth/login.html";
      return;
    }

    if (profile.status && profile.status !== "active") {
      msg(
        "Your account is not active. Contact your school administrator.",
        true
      );

      await signOut(auth);

      location.href = "../auth/login.html";
      return;
    }

    const displayName = profile.name || user.email || "Teacher";

    if ($("userName")) {
      $("userName").textContent = displayName;
    }

    if ($("userAvatar")) {
      $("userAvatar").textContent =
        displayName.charAt(0).toUpperCase();
    }

    await loadDashboard(user.uid);
  } catch (error) {
    console.error(
      "Teacher profile error:",
      error.code,
      error.message
    );

    msg(
      "Could not load teacher profile. Check your Firestore permissions and school account.",
      true
    );
  }
});

// Publish homework
const homeworkForm = $("homeworkForm");

if (homeworkForm) {
  homeworkForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!requireTeacher()) return;

    try {
      const title = valueOf("title");
      const description = valueOf("description");
      const subject = valueOf("subject");
      const className = valueOf("className");
      const dueDate = valueOf("dueDate");

      if (!title || !subject || !className || !dueDate) {
        msg(
          "Please fill in the homework title, subject, class, and due date.",
          true
        );
        return;
      }

      await addDoc(collection(db, "homework"), {
        title,
        description,
        subject,
        className,
        dueDate,
        teacherUid: currentUser.uid,
        createdAt: serverTimestamp()
      });

      msg("Homework published successfully.");

      homeworkForm.reset();

      await Promise.all([
        list(
          "homework",
          "homeworkList",
          homeworkColumns,
          [where("teacherUid", "==", currentUser.uid)]
        ),
        updateMetric(
          "homework",
          "homeworkMetric",
          currentUser.uid
        )
      ]);
    } catch (error) {
      console.error(
        "Homework publishing error:",
        error.code,
        error.message
      );

      msg(
        "Could not publish homework. Check the form and Firestore permissions.",
        true
      );
    }
  });
}

// Save attendance
const attendanceForm = $("attendanceForm");

if (attendanceForm) {
  attendanceForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!requireTeacher()) return;

    try {
      const studentUid = valueOf("studentUid");
      const className = valueOf("className");
      const date = valueOf("attendanceDate");
      const status = valueOf("attendanceStatus");

      if (!studentUid || !className || !date || !status) {
        msg(
          "Please fill in all attendance fields.",
          true
        );
        return;
      }

      if (!["present", "absent", "late"].includes(status.toLowerCase())) {
        msg(
          "Attendance status must be Present, Absent, or Late.",
          true
        );
        return;
      }

      await addDoc(collection(db, "attendance"), {
        studentUid,
        className,
        date,
        status: status.toLowerCase(),
        teacherUid: currentUser.uid,
        createdAt: serverTimestamp()
      });

      msg("Attendance saved successfully.");

      attendanceForm.reset();

      await Promise.all([
        list(
          "attendance",
          "attendanceList",
          attendanceColumns,
          [where("teacherUid", "==", currentUser.uid)]
        ),
        updateMetric(
          "attendance",
          "attendanceMetric",
          currentUser.uid
        )
      ]);
    } catch (error) {
      console.error(
        "Attendance error:",
        error.code,
        error.message
      );

      msg(
        "Could not save attendance. Check student assignment and Firestore rules.",
        true
      );
    }
  });
}

// Save examination results
const marksForm = $("marksForm");

if (marksForm) {
  marksForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!requireTeacher()) return;

    try {
      const studentUid = valueOf("studentUid");
      const className = valueOf("className");
      const subject = valueOf("subject");
      const examName = valueOf("examName");
      const obtainedValue = valueOf("marksObtained");
      const maxValue = valueOf("maxMarks");

      if (
        !studentUid ||
        !className ||
        !subject ||
        !examName ||
        obtainedValue === "" ||
        maxValue === ""
      ) {
        msg(
          "Please fill in all result fields.",
          true
        );
        return;
      }

      const obtained = Number(obtainedValue);
      const maximum = Number(maxValue);

      if (
        !Number.isFinite(obtained) ||
        !Number.isFinite(maximum) ||
        maximum <= 0 ||
        obtained < 0 ||
        obtained > maximum
      ) {
        msg(
          "Enter valid marks. Obtained marks cannot exceed maximum marks.",
          true
        );
        return;
      }

      await addDoc(collection(db, "results"), {
        studentUid,
        className,
        subject,
        examName,
        marksObtained: obtained,
        maxMarks: maximum,
        teacherUid: currentUser.uid,
        createdAt: serverTimestamp()
      });

      msg("Examination result saved successfully.");

      marksForm.reset();

      await Promise.all([
        list(
          "results",
          "resultsList",
          resultsColumns,
          [where("teacherUid", "==", currentUser.uid)]
        ),
        updateMetric(
          "results",
          "resultsMetric",
          currentUser.uid
        )
      ]);
    } catch (error) {
      console.error(
        "Result saving error:",
        error.code,
        error.message
      );

      msg(
        "Could not save the result. Check the form and Firestore permissions.",
        true
      );
    }
  });
}

// Sign out
document.querySelectorAll("[data-signout]").forEach((button) => {
  button.addEventListener("click", async () => {
    try {
      await signOut(auth);
      location.href = "../auth/login.html";
    } catch (error) {
      console.error(
        "Sign-out error:",
        error.code,
        error.message
      );

      msg("Could not sign out. Please try again.", true);
    }
  });
});

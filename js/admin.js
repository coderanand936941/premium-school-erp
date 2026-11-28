import {
  auth,
  db,
  firebaseConfigured
} from "./firebase.js";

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
  updateDoc,
  setDoc,
  query,
  where,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";


// ============================================
// HELPER FUNCTIONS
// ============================================

const $ = (id) => document.getElementById(id);

let currentUser = null;
let adminReady = false;


// Show message
function msg(message, isError = false) {
  const element = $("portalMessage");

  if (!element) {
    console.log(message);
    return;
  }

  element.textContent = message;
  element.classList.remove("hidden", "error");

  if (isError) {
    element.classList.add("error");
  }
}


// Escape HTML to prevent HTML injection
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}


// Format Firestore dates
function formatDate(value) {
  if (!value) return "—";

  try {
    if (typeof value.toDate === "function") {
      return value.toDate().toLocaleDateString("en-IN");
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return date.toLocaleDateString("en-IN");
  } catch {
    return "—";
  }
}


// Convert a value to readable text
function displayValue(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}


// ============================================
// TABLE FUNCTION
// FIXED: c[2] IS OPTIONAL
// ============================================

function table(items, columns, actions = "") {
  if (!items || items.length === 0) {
    return `
      <div class="empty-state">
        No records available yet.
      </div>
    `;
  }

  const headers = columns
    .map((column) => `<th>${safe(column[1])}</th>`)
    .join("");

  const rows = items.map((item) => {
    const cells = columns.map((column) => {
      const field = column[0];

      let value;

      // A custom formatter is optional.
      if (typeof column[2] === "function") {
        value = column[2](item);
      } else {
        value = item[field];
      }

      return `<td>${safe(displayValue(value))}</td>`;
    }).join("");

    const actionCell = actions
      ? `<td>${actions(item)}</td>`
      : "";

    return `<tr>${cells}${actionCell}</tr>`;
  }).join("");

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            ${headers}
            ${actions ? "<th>Action</th>" : ""}
          </tr>
        </thead>

        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}


// ============================================
// LOAD COLLECTION RECORDS
// ============================================

async function list(
  collectionName,
  targetId,
  columns,
  constraints = [],
  actions = ""
) {
  const element = $(targetId);

  if (!element) {
    console.warn(`HTML element not found: ${targetId}`);
    return;
  }

  element.innerHTML = `
    <div class="empty-state">Loading records...</div>
  `;

  try {
    const recordsQuery = query(
      collection(db, collectionName),
      ...constraints,
      limit(150)
    );

    const snapshot = await getDocs(recordsQuery);

    const items = snapshot.docs.map((record) => ({
      id: record.id,
      ...record.data()
    }));

    element.innerHTML = table(items, columns, actions);

  } catch (error) {
    console.error(
      `Could not load ${collectionName}:`,
      error
    );

    element.innerHTML = `
      <div class="empty-state">
        Could not load ${safe(collectionName)}.
        Check the browser console and Firestore permissions.
      </div>
    `;
  }
}


// ============================================
// DASHBOARD METRICS
// ============================================

async function countRecords(collectionName, constraints = []) {
  try {
    const recordsQuery = query(
      collection(db, collectionName),
      ...constraints
    );

    const snapshot = await getDocs(recordsQuery);

    return snapshot.size;

  } catch (error) {
    console.error(
      `Could not count ${collectionName}:`,
      error
    );

    return "—";
  }
}


async function loadMetrics() {
  const metrics = [
    {
      element: "studentsMetric",
      collectionName: "users",
      constraints: [
        where("role", "==", "student")
      ]
    },
    {
      element: "teachersMetric",
      collectionName: "users",
      constraints: [
        where("role", "==", "teacher")
      ]
    },
    {
      element: "admissionsMetric",
      collectionName: "admissions",
      constraints: []
    },
    {
      element: "pendingMetric",
      collectionName: "admissions",
      constraints: [
        where("status", "==", "pending")
      ]
    }
  ];

  await Promise.all(
    metrics.map(async (metric) => {
      const element = $(metric.element);

      if (!element) return;

      element.textContent = await countRecords(
        metric.collectionName,
        metric.constraints
      );
    })
  );
}


// ============================================
// STUDENTS
// ============================================

async function loadStudents() {
  await list(
    "users",
    "studentsList",
    [
      ["name", "Name"],
      ["email", "Email"],
      ["status", "Status"]
    ],
    [
      where("role", "==", "student")
    ]
  );
}


// ============================================
// TEACHERS
// ============================================

async function loadTeachers() {
  await list(
    "users",
    "teachersList",
    [
      ["name", "Name"],
      ["email", "Email"],
      ["status", "Status"]
    ],
    [
      where("role", "==", "teacher")
    ]
  );
}


// ============================================
// ADMISSIONS
// ============================================

const admissionColumns = [
  ["studentName", "Student"],
  ["classApplying", "Class"],
  ["parentName", "Parent"],
  ["parentEmail", "Email"],

  [
    "status",
    "Status",
    (item) => item.status || "pending"
  ],

  [
    "createdAt",
    "Applied",
    (item) => formatDate(item.createdAt)
  ]
];


function admissionActions(item) {
  return `
    <div class="inline-actions">

      <button
        class="small-button primary"
        data-admission="${safe(item.id)}"
        data-status="approved">
        Approve
      </button>

      <button
        class="small-button"
        data-admission="${safe(item.id)}"
        data-status="reviewing">
        Review
      </button>

      <button
        class="small-button danger"
        data-admission="${safe(item.id)}"
        data-status="rejected">
        Reject
      </button>

    </div>
  `;
}


async function loadAdmissions() {
  await list(
    "admissions",
    "admissionList",
    admissionColumns,
    [],
    admissionActions
  );
}


// ============================================
// FEES
// ============================================

async function loadFees() {
  await list(
    "fees",
    "feesList",
    [
      ["studentUid", "Student UID"],
      ["description", "Description"],
      ["amount", "Amount"],
      ["status", "Status"],
      ["dueDate", "Due Date"]
    ]
  );
}


// ============================================
// NOTICES
// ============================================

const noticeColumns = [
  ["title", "Title"],
  ["audience", "Audience"],
  ["body", "Details"],
  [
    "createdAt",
    "Published",
    (item) => formatDate(item.createdAt)
  ]
];


async function loadNotices() {
  await list(
    "notices",
    "noticeList",
    noticeColumns
  );
}


// ============================================
// LOAD SCHOOL SETTINGS
// ============================================

async function loadSchoolSettings() {
  try {
    const settingsRef = doc(
      db,
      "schoolSettings",
      "public"
    );

    const snapshot = await getDoc(settingsRef);

    if (!snapshot.exists()) {
      return;
    }

    const settings = snapshot.data();

    const fields = [
      "schoolName",
      "schoolEmail",
      "schoolPhone",
      "schoolAddress",
      "schoolTagline"
    ];

    fields.forEach((field) => {
      const element = $(field);

      if (element && settings[field] !== undefined) {
        element.value = settings[field] ?? "";
      }
    });

  } catch (error) {
    console.error(
      "Could not load school settings:",
      error
    );
  }
}


// ============================================
// INITIALIZE ADMIN DASHBOARD
// ============================================

onAuthStateChanged(auth, async (user) => {
  adminReady = false;
  currentUser = null;

  if (!user) {
    location.href = "../auth/login.html";
    return;
  }

  if (!firebaseConfigured) {
    msg(
      "Firebase configuration is missing in js/firebase.js.",
      true
    );
    return;
  }

  try {
    const userRef = doc(db, "users", user.uid);
    const userSnapshot = await getDoc(userRef);

    if (!userSnapshot.exists()) {
      msg(
        "Your account profile was not found in Firestore.",
        true
      );
      return;
    }

    const profile = userSnapshot.data();

    if (profile.role !== "admin") {
      msg(
        "Access denied. This account is not an administrator.",
        true
      );

      location.href = "../auth/login.html";
      return;
    }

    if (
      profile.status &&
      profile.status !== "active"
    ) {
      msg(
        "Your administrator account is not active.",
        true
      );
      return;
    }

    currentUser = user;
    adminReady = true;

    const displayName =
      profile.name ||
      user.displayName ||
      user.email ||
      "Administrator";

    const nameElement = $("userName");
    const avatarElement = $("userAvatar");

    if (nameElement) {
      nameElement.textContent = displayName;
    }

    if (avatarElement) {
      avatarElement.textContent =
        displayName.charAt(0).toUpperCase();
    }

    // Load dashboard sections.
    await Promise.all([
      loadStudents(),
      loadTeachers(),
      loadAdmissions(),
      loadFees(),
      loadNotices(),
      loadMetrics(),
      loadSchoolSettings()
    ]);

  } catch (error) {
    console.error(
      "Admin initialization error:",
      error
    );

    msg(
      "Could not load admin data. Check Firestore rules and browser console.",
      true
    );
  }
});


// ============================================
// ADMISSION STATUS UPDATE
// ============================================

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-admission]");

  if (!button || !currentUser || !adminReady) {
    return;
  }

  const admissionId = button.dataset.admission;
  const newStatus = button.dataset.status;

  const allowedStatuses = [
    "approved",
    "reviewing",
    "rejected"
  ];

  if (!allowedStatuses.includes(newStatus)) {
    msg("Invalid admission status.", true);
    return;
  }

  button.disabled = true;

  try {
    await updateDoc(
      doc(db, "admissions", admissionId),
      {
        status: newStatus,
        reviewedBy: currentUser.uid,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );

    msg(
      `Admission status updated to ${newStatus}.`
    );

    await loadAdmissions();
    await loadMetrics();

  } catch (error) {
    console.error(
      "Admission update error:",
      error
    );

    msg(
      "Could not update admission status. Check Firestore permissions.",
      true
    );

  } finally {
    button.disabled = false;
  }
});


// ============================================
// PUBLISH NOTICE
// ============================================

const noticeForm = $("noticeForm");

if (noticeForm) {
  noticeForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentUser || !adminReady) {
      msg("Administrator authentication required.", true);
      return;
    }

    const title = $("noticeTitle")?.value.trim();
    const body = $("noticeBody")?.value.trim();
    const audience = $("noticeAudience")?.value;

    if (!title || !body || !audience) {
      msg("Please complete all notice fields.", true);
      return;
    }

    try {
      await addDoc(
        collection(db, "notices"),
        {
          title,
          body,
          audience,
          createdBy: currentUser.uid,
          createdAt: serverTimestamp()
        }
      );

      noticeForm.reset();

      msg("Notice published successfully.");

      await loadNotices();

    } catch (error) {
      console.error(
        "Publish notice error:",
        error
      );

      msg(
        "Could not publish notice. Check Firestore admin permissions.",
        true
      );
    }
  });
}


// ============================================
// SAVE SCHOOL SETTINGS
// ============================================

const settingsForm = $("settingsForm");

if (settingsForm) {
  settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentUser || !adminReady) {
      msg("Administrator authentication required.", true);
      return;
    }

    try {
      await setDoc(
        doc(db, "schoolSettings", "public"),
        {
          schoolName: $("schoolName")?.value.trim() || "",
          schoolEmail: $("schoolEmail")?.value.trim() || "",
          schoolPhone: $("schoolPhone")?.value.trim() || "",
          schoolAddress: $("schoolAddress")?.value.trim() || "",
          schoolTagline: $("schoolTagline")?.value.trim() || "",
          updatedBy: currentUser.uid,
          updatedAt: serverTimestamp()
        },
        {
          merge: true
        }
      );

      msg("School settings saved successfully.");

    } catch (error) {
      console.error(
        "Save school settings error:",
        error
      );

      msg(
        "Could not save school settings. Check Firestore permissions.",
        true
      );
    }
  });
}


// ============================================
// SIGN OUT
// ============================================

document.querySelectorAll("[data-signout]").forEach((button) => {
  button.addEventListener("click", async () => {
    try {
      await signOut(auth);

      location.href = "../auth/login.html";

    } catch (error) {
      console.error("Sign out error:", error);
      msg("Could not sign out. Please try again.", true);
    }
  });
});
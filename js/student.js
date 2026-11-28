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
  query,
  where,
  limit
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";


// ========================================
// COMMON HELPERS
// ========================================

const $ = (id) => document.getElementById(id);

let currentUser = null;
let currentProfile = null;
let dashboardReady = false;


// Display a message
function message(text, bad = false) {
  const element = $("portalMessage");

  if (!element) {
    console.log(text);
    return;
  }

  element.textContent = text;

  element.classList.remove("hidden", "error");

  if (bad) {
    element.classList.add("error");
  }
}


// Escape HTML
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}


// Format date values
function formatDate(value) {
  if (!value) {
    return "—";
  }

  try {
    if (typeof value.toDate === "function") {
      return value.toDate().toLocaleDateString("en-IN");
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return date.toLocaleDateString("en-IN");

  } catch (error) {
    console.error("Date formatting error:", error);
    return "—";
  }
}


// Display values safely
function displayValue(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}


// ========================================
// TABLE RENDERING
// FIXED: OPTIONAL COLUMN FORMATTER
// ========================================

function table(items, cols) {
  if (!items || items.length === 0) {
    return `
      <div class="empty-state">
        No records available yet.
      </div>
    `;
  }

  const headers = cols
    .map((column) => {
      return `<th>${safe(column[1])}</th>`;
    })
    .join("");

  const rows = items
    .map((item) => {
      const cells = cols
        .map((column) => {
          let value;

          if (typeof column[2] === "function") {
            value = column[2](item);
          } else {
            value = item[column[0]];
          }

          return `<td>${safe(displayValue(value))}</td>`;
        })
        .join("");

      return `<tr>${cells}</tr>`;
    })
    .join("");

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>${headers}</tr>
        </thead>

        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}


// ========================================
// LOAD COLLECTION
// ========================================

async function loadList(
  collectionName,
  targetId,
  columns,
  constraints = []
) {
  const element = $(targetId);

  if (!element) {
    console.warn(`HTML element not found: ${targetId}`);
    return;
  }

  element.innerHTML = `
    <div class="empty-state">
      Loading records...
    </div>
  `;

  try {
    const recordsQuery = query(
      collection(db, collectionName),
      ...constraints,
      limit(100)
    );

    const snapshot = await getDocs(recordsQuery);

    const items = snapshot.docs.map((record) => ({
      id: record.id,
      ...record.data()
    }));

    element.innerHTML = table(items, columns);

  } catch (error) {
    console.error(
      `Could not load ${collectionName}:`,
      error
    );

    element.innerHTML = `
      <div class="empty-state">
        Could not load ${safe(collectionName)}.
        Check Firestore permissions and browser console.
      </div>
    `;
  }
}


// ========================================
// DASHBOARD METRICS
// ========================================

async function countRecords(
  collectionName,
  constraints = []
) {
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


async function loadMetrics(user) {
  const metrics = [
    {
      elementId: "attendanceMetric",
      collectionName: "attendance",
      constraints: [
        where("studentUid", "==", user.uid),
        where("status", "==", "present")
      ]
    },

    {
      elementId: "homeworkMetric",
      collectionName: "homework",
      constraints: []
    },

    {
      elementId: "resultsMetric",
      collectionName: "results",
      constraints: [
        where("studentUid", "==", user.uid)
      ]
    },

    {
      elementId: "feesMetric",
      collectionName: "fees",
      constraints: [
        where("studentUid", "==", user.uid)
      ]
    }
  ];

  await Promise.all(
    metrics.map(async (metric) => {
      const element = $(metric.elementId);

      if (!element) {
        return;
      }

      element.textContent = await countRecords(
        metric.collectionName,
        metric.constraints
      );
    })
  );
}


// ========================================
// LOAD NOTICES
// ========================================

async function loadNotices() {
  await loadList(
    "notices",
    "noticeList",
    [
      ["title", "Notice"],
      ["body", "Details"],
      [
        "createdAt",
        "Published",
        (item) => formatDate(item.createdAt)
      ]
    ],
    [
      where(
        "audience",
        "in",
        ["all", "student", "parent"]
      )
    ]
  );
}


// ========================================
// LOAD HOMEWORK
// ========================================

async function loadHomework() {
  await loadList(
    "homework",
    "homeworkList",
    [
      ["title", "Homework"],
      ["subject", "Subject"],
      ["className", "Class"],
      [
        "dueDate",
        "Due Date",
        (item) => formatDate(item.dueDate)
      ]
    ]
  );
}


// ========================================
// LOAD ATTENDANCE
// ========================================

async function loadAttendance(user) {
  await loadList(
    "attendance",
    "attendanceList",
    [
      [
        "date",
        "Date",
        (item) => formatDate(item.date)
      ],
      ["status", "Status"],
      ["className", "Class"]
    ],
    [
      where("studentUid", "==", user.uid)
    ]
  );
}


// ========================================
// LOAD RESULTS
// ========================================

async function loadResults(user) {
  await loadList(
    "results",
    "resultsList",
    [
      ["examName", "Exam"],
      ["subject", "Subject"],
      ["marksObtained", "Marks Obtained"],
      ["maxMarks", "Maximum Marks"]
    ],
    [
      where("studentUid", "==", user.uid)
    ]
  );
}


// ========================================
// LOAD FEES
// ========================================

async function loadFees(user) {
  await loadList(
    "fees",
    "feesList",
    [
      ["description", "Fee Description"],
      ["amount", "Amount"],
      ["status", "Status"],
      [
        "dueDate",
        "Due Date",
        (item) => formatDate(item.dueDate)
      ]
    ],
    [
      where("studentUid", "==", user.uid)
    ]
  );
}


// ========================================
// UPDATE PROFILE DISPLAY
// ========================================

function updateProfileDisplay(user, profile) {
  const name =
    profile.name ||
    user.displayName ||
    user.email ||
    "Student";

  const nameElement = $("userName");
  const avatarElement = $("userAvatar");
  const greetingElement = $("portalGreeting");

  if (nameElement) {
    nameElement.textContent = name;
  }

  if (avatarElement) {
    avatarElement.textContent =
      name.charAt(0).toUpperCase();
  }

  if (greetingElement) {
    greetingElement.textContent =
      `Welcome back, ${name}. Here is your school workspace.`;
  }
}


// ========================================
// INITIALIZE STUDENT / PARENT DASHBOARD
// ========================================

onAuthStateChanged(auth, async (user) => {
  dashboardReady = false;
  currentUser = null;
  currentProfile = null;

  if (!user) {
    location.href = "../auth/login.html";
    return;
  }

  if (!firebaseConfigured) {
    message(
      "Firebase configuration is missing in js/firebase.js.",
      true
    );

    return;
  }

  try {
    // Get the signed-in user's Firestore profile.
    const profileRef = doc(db, "users", user.uid);

    const profileSnapshot = await getDoc(profileRef);

    if (!profileSnapshot.exists()) {
      message(
        "Your school profile was not found. Contact the school administrator.",
        true
      );

      return;
    }

    const profile = profileSnapshot.data();

    // Only student and parent accounts belong here.
    if (!["student", "parent"].includes(profile.role)) {
      if (profile.role === "admin") {
        location.href = "../admin/dashboard.html";
      } else if (profile.role === "teacher") {
        location.href = "../teacher/dashboard.html";
      } else {
        message("Your account role is not authorized.", true);
      }

      return;
    }

    // Do not show portal data for inactive accounts.
    if (profile.status && profile.status !== "active") {
      message(
        "Your account is not active. Contact the school administrator.",
        true
      );

      return;
    }

    currentUser = user;
    currentProfile = profile;

    updateProfileDisplay(user, profile);

    dashboardReady = true;

    // Load all dashboard sections.
    await Promise.all([
      loadNotices(),
      loadHomework(),
      loadAttendance(user),
      loadResults(user),
      loadFees(user),
      loadMetrics(user)
    ]);

  } catch (error) {
    console.error(
      "Student dashboard initialization error:",
      error
    );

    message(
      "Could not load your profile. Check Firestore rules and browser console.",
      true
    );
  }
});


// ========================================
// SIGN OUT
// ========================================

document
  .querySelectorAll("[data-signout]")
  .forEach((button) => {
    button.addEventListener("click", async () => {
      try {
        await signOut(auth);

        location.href = "../auth/login.html";

      } catch (error) {
        console.error("Sign out error:", error);

        message(
          "Could not sign out. Please try again.",
          true
        );
      }
    });
  });
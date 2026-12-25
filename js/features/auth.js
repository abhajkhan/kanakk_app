import { state } from '../state.js';
import { auth, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged } from '../services/firebase.js';
import { attachDataListeners, detachDataListeners } from '../services/sync.js';

let authMode = 'signin';

function startAuth() {
  onAuthStateChanged(auth, (user) => {
    document.getElementById('authLoadingScreen').classList.add('hidden');
    if (user) {
      state.currentUser = user;
      document.getElementById('authScreen').classList.add('hidden');
      document.getElementById('appShell').classList.remove('hidden');
      updateProfileUI(user);
      attachDataListeners();
    } else {
      state.currentUser = null;
      detachDataListeners();
      document.getElementById('appShell').classList.add('hidden');
      document.getElementById('authScreen').classList.remove('hidden');
    }
  });
}

function updateProfileUI(user) {
  const displayName = user.displayName || (user.email ? user.email.split('@')[0] : 'User');
  document.getElementById('userName').textContent = displayName;
  document.getElementById('userEmail').textContent = user.email || '';

  const img = document.getElementById('userAvatar');
  const fallback = document.getElementById('userAvatarFallback');
  if (user.photoURL) {
    img.src = user.photoURL;
    img.classList.remove('hidden');
    fallback.classList.add('hidden');
  } else {
    img.classList.add('hidden');
    fallback.classList.remove('hidden');
    fallback.textContent = displayName.charAt(0).toUpperCase();
  }
}

function setAuthMode(mode) {
  authMode = mode;
  document.getElementById('authErrorBox').classList.add('hidden');
  document.getElementById('authTabSignIn').className = mode === 'signin'
    ? 'py-1.5 rounded-lg text-xs font-semibold bg-white text-notion-text shadow-sm transition'
    : 'py-1.5 rounded-lg text-xs font-medium text-notion-muted hover:text-notion-text transition';
  document.getElementById('authTabSignUp').className = mode === 'signup'
    ? 'py-1.5 rounded-lg text-xs font-semibold bg-white text-notion-text shadow-sm transition'
    : 'py-1.5 rounded-lg text-xs font-medium text-notion-muted hover:text-notion-text transition';
  document.getElementById('authSubmitBtn').textContent = mode === 'signin' ? 'Sign In' : 'Create Account';
}

async function signInWithGoogle() {
  try {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  } catch (err) {
    showAuthError(err.message);
  }
}

async function handleEmailAuth(e) {
  e.preventDefault();
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  document.getElementById('authErrorBox').classList.add('hidden');
  try {
    if (authMode === 'signin') {
      await signInWithEmailAndPassword(auth, email, password);
    } else {
      await createUserWithEmailAndPassword(auth, email, password);
    }
  } catch (err) {
    showAuthError(err.message);
  }
}

function showAuthError(msg) {
  const box = document.getElementById('authErrorBox');
  box.textContent = msg.replace('Firebase: ', '');
  box.classList.remove('hidden');
}

async function signOutUser() {
  await signOut(auth);
}

export { startAuth, setAuthMode, signInWithGoogle, handleEmailAuth, signOutUser };

// Firebase setup
import firebase from "firebase/app";
import "firebase/analytics";

// Firebase JS SDK configuration
const firebaseConfig = {
  apiKey: "AIzaSyB01YIbUc1n5TLrMe8umbPDcMNf19nvS_Y",
  authDomain: "bib-identification.firebaseapp.com",
  projectId: "bib-identification",
  storageBucket: "bib-identification.firebasestorage.app",
  messagingSenderId: "208677157472",
  appId: "1:208677157472:web:1c6b5904396df3e22ba105",
  measurementId: "G-RGYF3EJ4D3"
};

firebase.initializeApp(firebaseConfig);
firebase.analytics();

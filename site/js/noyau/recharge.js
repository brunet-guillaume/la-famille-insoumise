// Recharger la page sans rien faire perdre : on attend la fin de ce qui est en cours.

// création, carte reçue pas encore acceptée, sauvegarde, restauration, image ou GIF qui se calcule
const EN_COURS = '#creerSheet.on, #recuSheet.on, #sauveBtn.charge, #restaureBtn.charge, #partDit.charge';

export function recharge() {
  if (document.querySelector(EN_COURS)) setTimeout(recharge, 500);
  else location.reload();
}

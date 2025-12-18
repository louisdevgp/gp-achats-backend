import app from './app.js';
import dotenv from 'dotenv';

// Configuration de l'environnement
dotenv.config();
// Démarrage du serveur

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Serveur en cours d'exécution sur le port ${PORT}`);
});

// Fermeture propre de Prisma
process.on('SIGINT', async () => {
    await prisma.$disconnect();
    process.exit(0);
});


import firebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

/**
 * Dynamically loads the official Firebase modular SDK ONLY when a super-admin
 * explicitly clicks "Verify Firestore Connection", keeping Firebase out of all
 * public storefront and merchant runtime bundles.
 */
export async function testConnection(): Promise<void> {
  const [{ initializeApp, getApps }, { getFirestore, doc, getDoc }] = await Promise.all([
    import('firebase/app'),
    import('firebase/firestore/lite'),
  ]);
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  const db = getFirestore(app);
  try {
    await getDoc(doc(db, 'test', 'connection'));
  } catch (err) {
    if (err instanceof Error && err.message.includes('the client is offline')) {
      throw new Error('Firebase Firestore client appears offline.');
    }
    throw err;
  }
}

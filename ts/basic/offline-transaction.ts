import {
    Connection,
    Keypair,
    Transaction,
    NONCE_ACCOUNT_LENGTH,
    SystemProgram,
    sendAndConfirmTransaction,
    Commitment,
    NonceAccount
} from "@solana/web3.js";
import * as base58 from 'bs58';
import * as dotenv from "dotenv";

dotenv.config();

(async () => {
    try {
        const commitment: Commitment = 'processed';

        const connection = new Connection('https://api.testnet.v1.sonic.game', {
            commitment,
            wsEndpoint: 'wss://api.testnet.v1.sonic.game'
        });

        const feePayer = Keypair.fromSecretKey(base58.default.decode(process.env.SONIC_PRIVATE_KEY || ""));

        let nonceAccount = Keypair.generate();
        console.log(`nonce account: ${nonceAccount.publicKey.toBase58()}`);

        let initTx = new Transaction().add(
            // create nonce account
            SystemProgram.createAccount({
                fromPubkey: feePayer.publicKey,
                newAccountPubkey: nonceAccount.publicKey,
                lamports:
                    await connection.getMinimumBalanceForRentExemption(
                        NONCE_ACCOUNT_LENGTH
                    ),
                space: NONCE_ACCOUNT_LENGTH,
                programId: SystemProgram.programId
            }),
            // init nonce account
            SystemProgram.nonceInitialize({
                noncePubkey: nonceAccount.publicKey,
                authorizedPubkey: feePayer.publicKey
            })
        );

        console.log(
            `Nonce account created: https://explorer.sonic.game/tx/${await sendAndConfirmTransaction(connection, initTx, [feePayer, nonceAccount])}?cluster=testnet.v1`
        );

        let accountInfo = await connection.getAccountInfo(nonceAccount.publicKey);
        let nonceAccountData = NonceAccount.fromAccountData(accountInfo.data);
        console.log(`nonce: ${nonceAccountData.nonce}`);
        console.log(`authority: ${nonceAccountData.authorizedPubkey.toBase58()}`);

        let tx = new Transaction().add(
            // nonce advance must be the first instruction
            SystemProgram.nonceAdvance({
                noncePubkey: nonceAccount.publicKey,
                authorizedPubkey: feePayer.publicKey
            }),
            SystemProgram.transfer({
                fromPubkey: feePayer.publicKey,
                toPubkey: feePayer.publicKey,
                lamports: 1
            })
        );
        // assign `nonce` as recentBlockhash
        tx.recentBlockhash = nonceAccountData.nonce;
        tx.feePayer = feePayer.publicKey;
        tx.sign(feePayer);

        console.log(`txhash: https://explorer.sonic.game/tx/${await connection.sendRawTransaction(tx.serialize())}?cluster=testnet.v1`);
    } catch (error) {
        console.error(error);
    }
    }) ();
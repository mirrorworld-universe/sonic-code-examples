import { Commitment, Connection, Keypair } from "@solana/web3.js";
import {
    createMint,
    getOrCreateAssociatedTokenAccount,
    mintTo,
    burnChecked
} from "@solana/spl-token";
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
   
    const sender: Keypair = Keypair.fromSecretKey(base58.default.decode(process.env.SONIC_PRIVATE_KEY || ""));

    // Step 1: Create a new mint
    const mintAuthority = sender;
    const freezeAuthority = sender;
    const decimals = 2;

    console.log("Creating mint...");
    const mint = await createMint(
        connection,
        sender,
        mintAuthority.publicKey,
        freezeAuthority.publicKey,
        decimals
    );
    console.log("Mint created:", mint.toBase58());

    // Step 2: Create Associated Token Account
    console.log("Creating token account...");
    const tokenAccount = await getOrCreateAssociatedTokenAccount(
        connection,
        sender,
        mint,
        sender.publicKey
    );
    console.log("Token account:", tokenAccount.address.toBase58());

    // Step 3: Mint tokens
    const amountToMint = 1000;
    console.log("Minting tokens...");
    const mintTx = await mintTo(
        connection,
        sender,
        mint,
        tokenAccount.address,
        mintAuthority,
        amountToMint
    );
    console.log("Mint transaction:", `https://explorer.sonic.game/tx/${mintTx}?cluster=testnet.v1`);

    // Step 4: Burn tokens
    const amountToBurn = 500;
    console.log("Burning tokens...");
    const burnTx = await burnChecked(
        connection,
        sender,
        tokenAccount.address,
        mint,
        sender,
        amountToBurn,
        decimals
    );
    console.log("Burn transaction:", `https://explorer.sonic.game/tx/${burnTx}?cluster=testnet.v1`);
    } catch (error) {
        console.error(error);
    }
})();
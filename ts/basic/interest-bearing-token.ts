import { Commitment, Connection, Keypair, PublicKey, sendAndConfirmTransaction, SystemProgram, Transaction } from "@solana/web3.js";
import {
    ExtensionType,
    getMintLen,
    TOKEN_2022_PROGRAM_ID,
    getMint,
    getInterestBearingMintConfigState,
    updateRateInterestBearingMint,
    createInitializeInterestBearingMintInstruction,
    createInitializeMintInstruction,
} from "@solana/spl-token";
import * as base58 from 'bs58';
import * as dotenv from "dotenv";

dotenv.config();

export async function createTokenWithInterestRateExtension(
    connection: Connection,
    payer: Keypair,
    mint: PublicKey,
    rateAuthority: Keypair,
    rate: number,
    mintKeypair: Keypair,
) {
    const mintAuthority = payer;
    const decimals = 9;

    const extensions = [ExtensionType.InterestBearingConfig];
    const mintLen = getMintLen(extensions);
    const mintLamports =
        await connection.getMinimumBalanceForRentExemption(mintLen);

    const mintTransaction = new Transaction().add(
        SystemProgram.createAccount({
            fromPubkey: payer.publicKey,
            newAccountPubkey: mint,
            space: mintLen,
            lamports: mintLamports,
            programId: TOKEN_2022_PROGRAM_ID,
        }),
        createInitializeInterestBearingMintInstruction(
            mint,
            rateAuthority.publicKey,
            rate,
            TOKEN_2022_PROGRAM_ID,
        ),
        createInitializeMintInstruction(
            mint,
            decimals,
            mintAuthority.publicKey,
            null,
            TOKEN_2022_PROGRAM_ID,
        ),
    );

    return await sendAndConfirmTransaction(
        connection,
        mintTransaction,
        [payer, mintKeypair],
        undefined,
    );
}

interface GetInterestBearingMint {
    connection: Connection;
    mint: PublicKey;
}

async function getInterestBearingMint(inputs: GetInterestBearingMint) {
    const { connection, mint } = inputs;
    // retrieves information of the mint
    const mintAccount = await getMint(
        connection,
        mint,
        undefined,
        TOKEN_2022_PROGRAM_ID,
    );

    // retrieves the interest state of mint
    const interestBearingMintConfig =
        await getInterestBearingMintConfigState(mintAccount);

    // returns the current interest rate
    return interestBearingMintConfig?.currentRate;
}

(async () => {
    try {
        console.log("Creating interest bearing token...");
        const commitment: Commitment = 'processed';

        const connection = new Connection('https://api.testnet.v1.sonic.game', {
            commitment,
            wsEndpoint: 'wss://api.testnet.v1.sonic.game'
        });

        const payer = Keypair.fromSecretKey(base58.default.decode(process.env.SONIC_PRIVATE_KEY || ""));
        const mintKeypair = Keypair.generate()
        const mint = mintKeypair.publicKey;
        const rateAuthority = payer;
        const rate = 32_767;

        // Create interest bearing token
        const mintTx = await createTokenWithInterestRateExtension(
            connection,
            payer,
            mint,
            rateAuthority,
            rate,
            mintKeypair,
        );

        console.log(`Mint transaction: https://explorer.sonic.game/tx/${mintTx}?cluster=testnet.v1`);


        const initialRate = await getInterestBearingMint({ connection, mint});
        console.log(`Initial Interest rate: ${initialRate}`);

        const updateRateTx = await updateRateInterestBearingMint(
            connection,
            payer,
            mint,
            payer,
            10, // updated rate
            undefined,
            undefined,
            TOKEN_2022_PROGRAM_ID,
        );
        console.log(`Update rate transaction: https://explorer.sonic.game/tx/${updateRateTx}?cluster=testnet.v1`);
        const updatedRate = await getInterestBearingMint({ connection, mint });
        console.log(`Updated Interest rate: ${updatedRate}`);

        
    } catch (error) {
        console.error(error);
    }
})();

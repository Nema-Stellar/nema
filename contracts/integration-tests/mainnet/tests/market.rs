//! Same snapshot, vault, depositor, pool and strategy. Only the spoke changes.
//! Amounts are in 10^-7 USDT0 or shares unless marked as RAY.
use std::{env, fs, path::PathBuf};

use kanatoko::{
    mainnet,
    soroban_sdk::{self, Address, Map, Symbol, TryFromVal, Val, I256},
    InvokeErrorKind, ScenarioFork,
};

const ASSET: &str = "CBSJZEIO5C7KC2SF3MKSNXXJSW5G3VTNBX4ATMKUI3B2MR4JKM4R26YF";
const CONTROLLER: &str = "CAUCMIN5KSXEVZ7NMXR3LZATGD5EFIEUI5XWTFLYRO2R5OTXI22WE5JX";
const POOL: &str = "CBXRNDQMAJFG4VUKMKFEMFS75UUXE2SPSNV4LEEFCSNBCN66PYRWBKXO";
const UNIT: i128 = 10_000_000;
const LOCKED: i128 = 1_000;
const SPOKE_SUPPLY_CAP_REACHED: u32 = 311;

#[soroban_sdk::contracttype]
#[derive(Clone)]
struct HubAssetKey {
    hub_id: u32,
    asset: Address,
}

fn exercise(f: &ScenarioFork<'_>, vault_wasm: &[u8], strategy_wasm: &[u8], spoke: u32) {
    let env = f.env();
    f.mock_all_auths();
    let user = f.local_account("nema-user-1");
    let admin = f.local_account("nema-admin");
    let asset = f.contract(ASSET);
    let controller = f.contract(CONTROLLER);
    let pool: Address = f.invoke(&controller, "get_pool_address", ());
    assert_eq!(pool, f.contract(POOL));
    let key = HubAssetKey {
        hub_id: 1,
        asset: asset.clone(),
    };
    let reserves = || f.invoke::<i128>(&pool, "get_reserves", (key.clone(),));
    let initial = reserves();

    // Read the listing and its indexed usage from the same ledger as the pool.
    let cfg: Map<Symbol, Val> = f.invoke(&controller, "get_spoke_asset", (spoke, key.clone()));
    let usage: Map<Symbol, i128> = f.invoke(&controller, "get_spoke_usage", (spoke, key.clone()));
    let index: Map<Symbol, i128> = f.invoke(&controller, "get_market_index", (key.clone(),));
    let cap = i128::try_from_val(env, &cfg.get(Symbol::new(env, "supply_cap")).unwrap()).unwrap();
    let scaled = usage.get(Symbol::new(env, "supplied_scaled_ray")).unwrap();
    let supply_index = index.get(Symbol::new(env, "supply_index")).unwrap();
    // Both the normalized supply and its index are RAY (10^27). Floor to token units.
    let wide = |n| I256::from_i128(env, n);
    let used = wide(scaled)
        .mul(&wide(supply_index))
        .div(&wide(10i128.pow(27)))
        .div(&wide(10i128.pow(20)))
        .to_i128()
        .unwrap();
    println!(
        "spoke={spoke} cap={cap} used={used} headroom={}",
        cap - used
    );

    // Match the allocations and first deposit in tests/flow.rs.
    let amount = 1_000 * UNIT;
    f.fund_local_account(&user, 100 * UNIT as i64);
    f.invoke::<()>(&asset, "trust", (user.clone(),));
    f.invoke::<()>(&asset, "mint", (user.clone(), amount));
    let share = env
        .register_stellar_asset_contract_v2(admin.clone())
        .address();
    f.invoke::<()>(&share, "trust", (user.clone(),));
    let vault = f.deploy(
        vault_wasm,
        (
            admin.clone(),
            asset.clone(),
            share.clone(),
            admin,
            1000u32,
            500u32,
            0u64,
        ),
    );
    f.invoke::<()>(&share, "set_admin", (vault.clone(),));
    let strategy = f.deploy(
        strategy_wasm,
        (
            vault.clone(),
            asset.clone(),
            controller.clone(),
            1u32,
            spoke,
        ),
    );
    f.invoke::<u64>(&vault, "propose_strategy", (strategy.clone(), 10000u32));
    f.invoke::<()>(&vault, "activate_strategy", (strategy.clone(),));
    f.invoke::<()>(&vault, "set_allocation", (strategy.clone(), 9500u32));
    let balance =
        |token: &Address, who: &Address| f.invoke::<i128>(token, "balance", (who.clone(),));
    let shares: i128 = f.invoke(&vault, "deposit", (user.clone(), amount, 0i128));
    assert_eq!(shares, amount - LOCKED);
    assert_eq!(balance(&asset, &user), 0);
    let position = || f.invoke::<i128>(&strategy, "balance", ());
    let idle = || balance(&asset, &vault);
    // Setup and depositor auth are mocked. The keeper receives no authorizations.
    let rebalance = || {
        env.set_auths(&[]);
        f.try_invoke::<i128>(&vault, "rebalance", (strategy.clone(),))
    };
    let result = rebalance();
    println!(
        "spoke={spoke} rebalance={result:?} idle={} position={} reserve_delta={}",
        idle(),
        position(),
        reserves() - initial
    );
    if spoke == 1 {
        assert_eq!(cap, 50_000 * UNIT);
        assert!(used > cap);
        assert_eq!(
            result.unwrap_err().kind,
            InvokeErrorKind::Contract(SPOKE_SUPPLY_CAP_REACHED)
        );
        assert_eq!(idle(), amount);
        assert_eq!(position(), 0);
        assert_eq!(reserves(), initial);
        assert_eq!(balance(&asset, &strategy), 0);
        assert_eq!(f.invoke::<u64>(&strategy, "account_id", ()), 0);
        // 10 basis points on 1,000 USDT0 asks the keeper to place just 1 USDT0.
        f.mock_all_auths();
        f.invoke::<()>(&vault, "set_allocation", (strategy.clone(), 10u32));
        assert_eq!(
            rebalance().unwrap_err().kind,
            InvokeErrorKind::Contract(SPOKE_SUPPLY_CAP_REACHED)
        );
        assert_eq!((idle(), position(), reserves()), (amount, 0, initial));
        println!("spoke=1 retry=1 USDT0 refused by cap");
    } else {
        assert_eq!(spoke, 4);
        assert_eq!(cap, 100_000 * UNIT);
        assert!(cap - used >= 950 * UNIT);
        assert_eq!(result.unwrap(), 950 * UNIT);
        assert_eq!(
            (idle(), position(), reserves() - initial),
            (50 * UNIT, 950 * UNIT, 950 * UNIT)
        );
        let id = f.invoke::<u64>(&strategy, "account_id", ());
        assert_ne!(id, 0);
        assert_eq!(
            position(),
            f.invoke::<i128>(&controller, "get_collateral_amount", (id, key.clone()))
        );
    }
    f.mock_all_auths();
    let invested = position();
    for burn in [25 * UNIT, shares - 25 * UNIT] {
        let preview: i128 = f.invoke(&vault, "preview_withdraw", (burn,));
        let before = balance(&asset, &user);
        let paid: i128 = f.invoke(&vault, "withdraw", (user.clone(), burn, 0i128));
        println!(
            "burn={burn} preview={preview} paid={paid} wallet={}",
            balance(&asset, &user)
        );
        assert_eq!(paid, preview);
        assert_eq!(paid, burn);
        if burn == 25 * UNIT {
            // The first payment fits in the vault buffer on both paths.
            assert_eq!(position(), invested);
            assert_eq!(reserves() - initial, invested);
        }
        assert_eq!(balance(&asset, &user) - before, paid);
    }
    assert_eq!(balance(&asset, &user), amount - LOCKED);
    assert_eq!(balance(&asset, &strategy), 0);
    assert_eq!(balance(&share, &user), 0);
    let remaining = if spoke == 1 { 0 } else { LOCKED };
    assert_eq!(
        (idle(), position(), reserves() - initial),
        (LOCKED - remaining, remaining, remaining)
    );
    assert_eq!(f.invoke::<i128>(&vault, "total_assets", ()), LOCKED);
    assert_eq!(balance(&share, &vault), LOCKED);
}

#[test]
fn same_deposit_different_spoke_caps() {
    let target = env::var_os("CARGO_TARGET_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("../../target"));
    let wasm = target.join("wasm32v1-none/release");
    let vault = fs::read(wasm.join("nema_vault.wasm"))
        .expect("run stellar contract build --locked in contracts first");
    let strategy = fs::read(wasm.join("nema_strategy_xoxno.wasm"))
        .expect("run stellar contract build --locked in contracts first");

    // Each run starts from the original ledger, without the other vault or its balances.
    for spoke in [1, 4] {
        let run = mainnet()
            .cache("fixtures/mainnet.json")
            .offline()
            .run(|f| exercise(f, &vault, &strategy, spoke))
            .unwrap();
        let source = run.fixture().provenance();
        assert_eq!(source.ledger_sequence(), 66_267_572);
        assert_eq!(
            source.ledger_hash(),
            "3b6866c4b66641641ec1b1a4a3ad265a572f87911cf1a0d0da10a8cad5e845b9"
        );

        let report = run.fixture().report();
        println!(
            "present={} absent={} replay_rpc={}",
            report.present_entries(),
            report.absent_entries(),
            report.final_replay_rpc_reads()
        );
        assert_eq!(report.final_replay_rpc_reads(), 0);
    }
}
